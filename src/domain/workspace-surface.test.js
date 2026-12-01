import assert from 'node:assert/strict';
import test from 'node:test';

import { deriveWorkspaceSurface } from './workspace-surface.js';
import { WORKSPACE_VIEW_MODES } from './workspace-view.js';

test('exposes only board-owned tools on the board', () => {
  assert.deepEqual(
    deriveWorkspaceSurface({
      authenticated: true,
      mode: WORKSPACE_VIEW_MODES.BOARD,
    }),
    {
      showCanvas: true,
      showBoardTools: true,
      showDecompositionTools: false,
      showSequenceTools: false,
      showUpstream: false,
      showResourcePalette: true,
      showStepPicker: false,
      showUpstreamComposer: false,
    },
  );
});

test('exposes only decomposition-owned tools in decomposition', () => {
  assert.deepEqual(
    deriveWorkspaceSurface({
      authenticated: true,
      mode: WORKSPACE_VIEW_MODES.DECOMPOSITION,
    }),
    {
      showCanvas: true,
      showBoardTools: false,
      showDecompositionTools: true,
      showSequenceTools: false,
      showUpstream: false,
      showResourcePalette: false,
      showStepPicker: true,
      showUpstreamComposer: false,
    },
  );
});

test('exposes sequence tools and the shared step picker in sequence', () => {
  assert.deepEqual(
    deriveWorkspaceSurface({
      authenticated: true,
      mode: WORKSPACE_VIEW_MODES.SEQUENCE,
    }),
    {
      showCanvas: true,
      showBoardTools: false,
      showDecompositionTools: false,
      showSequenceTools: true,
      showUpstream: false,
      showResourcePalette: false,
      showStepPicker: true,
      showUpstreamComposer: false,
    },
  );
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
      showDecompositionTools: false,
      showSequenceTools: false,
      showUpstream: false,
      showResourcePalette: false,
      showStepPicker: false,
      showUpstreamComposer: false,
    },
  );
});
