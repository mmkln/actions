import { WORKSPACE_VIEW_MODES } from './workspace-view.js';

export function deriveWorkspaceSurface({ authenticated, mode }) {
  const board = authenticated && mode === WORKSPACE_VIEW_MODES.BOARD;
  const decomposition = (
    authenticated && mode === WORKSPACE_VIEW_MODES.DECOMPOSITION
  );
  const sequence = authenticated && mode === WORKSPACE_VIEW_MODES.SEQUENCE;
  const upstream = authenticated && mode === WORKSPACE_VIEW_MODES.UPSTREAM;

  return Object.freeze({
    showCanvas: board || decomposition || sequence,
    showBoardTools: board,
    showDecompositionTools: decomposition,
    showSequenceTools: sequence,
    showUpstream: upstream,
    showDependencies: authenticated && (
      mode === WORKSPACE_VIEW_MODES.DEPENDENCIES || mode === WORKSPACE_VIEW_MODES.REQUIREMENTS
    ),
    showResourcePalette: board,
    showStepPicker: decomposition || sequence,
    showUpstreamComposer: upstream,
  });
}
