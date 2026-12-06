import { isThoughtKind } from './thought-kinds.js';

export function createResourceEditorState() {
  return Object.freeze({
    resource: null,
    draftTitle: '',
    draftKnowledgeKind: null,
    saving: false,
    error: null,
  });
}

export function openResourceEditor(resource) {
  return Object.freeze({
    resource,
    draftTitle: resource.title,
    draftKnowledgeKind: resource.kind === 'thought'
      ? (resource.knowledge_kind ?? 'thought')
      : null,
    saving: false,
    error: null,
  });
}

export function changeResourceEditorTitle(state, draftTitle) {
  return Object.freeze({ ...state, draftTitle, error: null });
}

export function changeResourceEditorKnowledgeKind(state, draftKnowledgeKind) {
  if (state.saving || state.resource?.kind !== 'thought' || !isThoughtKind(draftKnowledgeKind)) {
    return state;
  }
  return Object.freeze({ ...state, draftKnowledgeKind, error: null });
}

export function resourceEditorChanges(state) {
  if (!state.resource) return {};
  const changes = {};
  const title = state.draftTitle.trim();
  if (title !== state.resource.title) changes.title = title;
  if (
    state.resource.kind === 'thought'
    && isThoughtKind(state.draftKnowledgeKind)
    && state.draftKnowledgeKind !== (state.resource.knowledge_kind ?? 'thought')
  ) {
    changes.knowledgeKind = state.draftKnowledgeKind;
  }
  return changes;
}

export function beginResourceEditorSave(state) {
  return Object.freeze({ ...state, saving: true, error: null });
}

export function failResourceEditorSave(state, error) {
  return Object.freeze({ ...state, saving: false, error });
}

export function canSaveResourceEditor(state) {
  const title = state.draftTitle.trim();
  return Boolean(
    state.resource
    && !state.saving
    && title
    && Object.keys(resourceEditorChanges(state)).length,
  );
}
