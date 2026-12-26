import assert from 'node:assert/strict';
import test from 'node:test';

import { deriveWorkspaceSurface } from './workspace-surface.js';
import { WORKSPACE_VIEW_MODES } from './workspace-view.js';

test('exposes only board-owned tools on the board', () => {
  assert.deepEqual(
    deriveWorkspaceSurface({
      authenticated: true,
      mode: WORKSPACE_VIEW_MODES.BOARD,
      boardReady: true,
    }),
    {
      showCanvas: true,
      showBoardTools: true,
      showUpstream: false,
      showGraphWorkspace: false,
      showResourcePalette: true,
      showUpstreamComposer: false,
    },
  );
});

test('opening a board renders the scene but not the tools or palette', () => {
  const surface = deriveWorkspaceSurface({
    authenticated: true, mode: WORKSPACE_VIEW_MODES.BOARD, boardReady: false,
  });
  assert.deepEqual(Object.keys(surface).filter(key => surface[key]), ['showCanvas']);
});

test('dependency maps do not expose the canvas, search palette or upstream', () => {
  for (const mode of [WORKSPACE_VIEW_MODES.ACTION, WORKSPACE_VIEW_MODES.DEPENDENCIES, WORKSPACE_VIEW_MODES.REQUIREMENTS]) {
    for (const authenticated of [true, false]) {
      const surface = deriveWorkspaceSurface({ authenticated, mode });
      assert.deepEqual(Object.keys(surface).filter(key => surface[key]), authenticated ? ['showGraphWorkspace'] : []);
    }
  }
});

test('hides every workspace surface for a guest', () => {
  assert.deepEqual(
    deriveWorkspaceSurface({
      authenticated: false,
      mode: WORKSPACE_VIEW_MODES.BOARD,
    }),
    {
      showCanvas: false,
      showBoardTools: false,
      showUpstream: false,
      showGraphWorkspace: false,
      showResourcePalette: false,
      showUpstreamComposer: false,
    },
  );
});
