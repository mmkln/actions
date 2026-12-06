import assert from 'node:assert/strict';
import test from 'node:test';

import {
  beginResourceEditorSave,
  canSaveResourceEditor,
  changeResourceEditorTitle,
  changeResourceEditorKnowledgeKind,
  createResourceEditorState,
  openResourceEditor,
  failResourceEditorSave,
  resourceEditorChanges,
} from './resource-editor-state.js';

test('opens an editor from a hydrated resource', () => {
  const resource = { kind: 'thought', resource_id: '1', title: 'Before' };
  const state = openResourceEditor(resource);

  assert.equal(state.resource, resource);
  assert.equal(state.draftTitle, 'Before');
  assert.equal(canSaveResourceEditor(state), false);
});

test('type-only and combined edits share one draft; selecting the original type is not dirty', () => {
  const opened = openResourceEditor({ kind: 'thought', title: 'Before', knowledge_kind: 'quote' });
  const changed = changeResourceEditorKnowledgeKind(opened, 'hypothesis');
  assert.equal(opened.draftKnowledgeKind, 'quote');
  assert.equal(changed.resource.knowledge_kind, 'quote');
  assert.equal(canSaveResourceEditor(changed), true);
  assert.deepEqual(resourceEditorChanges(changed), { knowledgeKind: 'hypothesis' });
  assert.deepEqual(resourceEditorChanges(changeResourceEditorTitle(changed, ' After ')), {
    title: 'After', knowledgeKind: 'hypothesis',
  });
  assert.equal(canSaveResourceEditor(changeResourceEditorKnowledgeKind(changed, 'quote')), false);
  assert.equal(changeResourceEditorKnowledgeKind(changed, 'invalid'), changed);
  const saving = beginResourceEditorSave(changed);
  assert.equal(changeResourceEditorKnowledgeKind(saving, 'question'), saving);
  const error = new Error('Conflict');
  const failed = failResourceEditorSave(saving, error);
  assert.equal(failed.draftKnowledgeKind, 'hypothesis');
  assert.equal(failed.error, error);
  assert.equal(canSaveResourceEditor(failed), true);
});

test('unknown source types survive title edits; legacy thoughts default to thought', () => {
  const unknown = openResourceEditor({ kind: 'thought', title: 'Before', knowledge_kind: 'future_kind' });
  assert.equal(unknown.draftKnowledgeKind, 'future_kind');
  assert.equal(canSaveResourceEditor(unknown), false);
  assert.deepEqual(resourceEditorChanges(changeResourceEditorTitle(unknown, 'After')), { title: 'After' });
  assert.deepEqual(resourceEditorChanges(changeResourceEditorKnowledgeKind(unknown, 'thought')), {
    knowledgeKind: 'thought',
  });
  const legacy = openResourceEditor({ kind: 'thought', title: 'Before' });
  assert.equal(legacy.draftKnowledgeKind, 'thought');
  assert.equal(canSaveResourceEditor(legacy), false);
  const action = openResourceEditor({ kind: 'action', title: 'Before' });
  assert.equal(action.draftKnowledgeKind, null);
  assert.equal(changeResourceEditorKnowledgeKind(action, 'quote'), action);
});

test('allows a non-empty changed title and blocks saves while busy', () => {
  const opened = openResourceEditor({ title: 'Before' });
  const changed = changeResourceEditorTitle(opened, 'After');

  assert.equal(canSaveResourceEditor(changed), true);
  assert.equal(canSaveResourceEditor(beginResourceEditorSave(changed)), false);
  assert.equal(
    canSaveResourceEditor(changeResourceEditorTitle(opened, '   ')),
    false,
  );
  assert.equal(createResourceEditorState().resource, null);
});
