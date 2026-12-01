import assert from 'node:assert/strict';
import test from 'node:test';

import { createBoardWorkspace } from './controller.js';

test('enables the resource palette only while the board owns the surface', () => {
  const calls = [];
  const workspace = createBoardWorkspace({
    host: {},
    catalogApi: {},
    getContext: () => ({}),
    createPalette: () => ({
      close: () => calls.push('close'),
      destroy: () => {},
      isOpen: () => false,
      open: () => {},
      refresh: () => {},
      reset: () => {},
      setDisabled: (disabled) => calls.push(`disabled:${disabled}`),
    }),
  });

  workspace.setDisabled(false);
  workspace.activate();
  workspace.deactivate();

  assert.deepEqual(calls, [
    'disabled:true',
    'disabled:false',
    'close',
    'disabled:true',
  ]);
});
