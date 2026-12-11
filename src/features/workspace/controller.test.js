import assert from 'node:assert/strict';
import test from 'node:test';

import { createWorkspaceController } from './controller.js';

function workspace(name, calls) {
  return {
    activate: (view) => calls.push(`${name}:activate:${view.mode}`),
    update: (view) => calls.push(`${name}:update:${view.mode}`),
    deactivate: () => calls.push(`${name}:deactivate`),
    render: () => calls.push(`${name}:render`),
    handleKeyDown: () => name === 'decomposition',
    isOverlayOpen: () => name === 'decomposition',
    destroy: () => calls.push(`${name}:destroy`),
  };
}

test('keeps exactly one workspace active and delegates its behavior', () => {
  const calls = [];
  const board = workspace('board', calls);
  const decomposition = workspace('decomposition', calls);
  const controller = createWorkspaceController({
    workspaces: { board, decomposition },
  });

  controller.activate({ mode: 'board' });
  controller.activate({ mode: 'board' });
  controller.activate({ mode: 'decomposition' });
  controller.render();

  assert.deepEqual(calls, [
    'board:activate:board',
    'board:update:board',
    'board:deactivate',
    'decomposition:activate:decomposition',
    'decomposition:render',
  ]);
  assert.equal(controller.handleKeyDown({ key: 'Escape' }), true);
  assert.equal(controller.isOverlayOpen(), true);
});

test('destroys each registered workspace once', () => {
  const calls = [];
  const board = workspace('board', calls);
  const controller = createWorkspaceController({
    workspaces: { board, alias: board },
  });

  controller.activate({ mode: 'board' });
  controller.destroy();

  assert.equal(calls.filter((call) => call === 'board:destroy').length, 1);
});

test('workspace receives keyup and open-overlay typing, but not unrelated text input', () => {
  let open = false;
  const events = [];
  const controller = createWorkspaceController({ workspaces: {
    board: {
      isOverlayOpen: () => open,
      handleKeyDown(event) { events.push(event.key); return true; },
      handleKeyUp(event) { events.push(event.code); return true; },
    },
  } });
  controller.activate({ mode: 'board' });
  const input = { closest: () => true };
  assert.equal(controller.handleKeyDown({ key: 'v', target: input }), false);
  open = true;
  assert.equal(controller.handleKeyDown({ key: 'Escape', target: input }), true);
  assert.equal(controller.handleKeyUp({ code: 'KeyV' }), true);
  assert.deepEqual(events, ['Escape', 'KeyV']);
});
