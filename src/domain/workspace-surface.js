import { WORKSPACE_VIEW_MODES } from './workspace-view.js';

export function deriveWorkspaceSurface({ authenticated, mode, boardReady = false }) {
  const board = authenticated && mode === WORKSPACE_VIEW_MODES.BOARD;
  const tools = board && boardReady;
  const upstream = authenticated && mode === WORKSPACE_VIEW_MODES.UPSTREAM;

  return Object.freeze({
    showCanvas: board,
    showBoardTools: tools,
    showUpstream: upstream,
    showGraphWorkspace: authenticated && (
      mode === WORKSPACE_VIEW_MODES.ACTION || mode === WORKSPACE_VIEW_MODES.DEPENDENCIES || mode === WORKSPACE_VIEW_MODES.REQUIREMENTS
    ),
    showResourcePalette: tools,
    showUpstreamComposer: upstream,
  });
}
