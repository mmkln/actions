import { WORKSPACE_VIEW_MODES } from './workspace-view.js';

export function deriveWorkspaceSurface({ authenticated, mode }) {
  const board = authenticated && mode === WORKSPACE_VIEW_MODES.BOARD;
  const upstream = authenticated && mode === WORKSPACE_VIEW_MODES.UPSTREAM;

  return Object.freeze({
    showCanvas: board,
    showBoardTools: board,
    showUpstream: upstream,
    showDependencies: authenticated && (
      mode === WORKSPACE_VIEW_MODES.DEPENDENCIES || mode === WORKSPACE_VIEW_MODES.REQUIREMENTS
    ),
    showResourcePalette: board,
    showUpstreamComposer: upstream,
  });
}
