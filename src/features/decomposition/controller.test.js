import assert from 'node:assert/strict';
import test from 'node:test';

import { createDecompositionWorkspace } from './controller.js';

test('owns the picker lifecycle and opens it for the active root', () => {
  const calls = [];
  const workspace = createDecompositionWorkspace({
    host: {},
    catalogApi: {},
    isStep: () => false,
    onAddStep: async () => {},
    createPicker: () => ({
      close: () => calls.push('close'),
      destroy: () => {},
      isOpen: () => false,
      open: ({ parentId }) => calls.push(`open:${parentId}`),
      refresh: () => {},
      reset: () => {},
      setDisabled: (disabled) => calls.push(`disabled:${disabled}`),
    }),
  });

  workspace.setDisabled(false);
  workspace.activate({ rootItemId: 'root' });
  workspace.openStepPicker();
  workspace.deactivate();

  assert.deepEqual(calls, [
    'disabled:true',
    'disabled:false',
    'open:root',
    'close',
    'disabled:true',
  ]);
});

test('maps Ctrl+K to Add step only while decomposition is active', () => {
  let prevented = false;
  let opens = 0;
  const workspace = createDecompositionWorkspace({
    host: {},
    catalogApi: {},
    isStep: () => false,
    onAddStep: async () => {},
    createPicker: () => ({
      close: () => {},
      destroy: () => {},
      isOpen: () => false,
      open: () => { opens += 1; },
      refresh: () => {},
      reset: () => {},
      setDisabled: () => {},
    }),
  });
  workspace.setDisabled(false);
  workspace.activate({ rootItemId: 'root' });

  const handled = workspace.handleKeyDown({
    code: 'KeyK',
    ctrlKey: true,
    metaKey: false,
    altKey: false,
    preventDefault: () => { prevented = true; },
  });

  assert.equal(handled, true);
  assert.equal(prevented, true);
  assert.equal(opens, 1);
});
