import { WORKSPACE_VIEW_MODES } from '../domain/workspace-view.js';

export function createBoardPresentation({ items }) {
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.BOARD,
    items,
    addStep: null,
    rootId: null,
    childIds: Object.freeze([]),
  });
}

export function resolvePresentationPosition(presentation, item) {
  if (
    !presentation
    || presentation.mode === WORKSPACE_VIEW_MODES.BOARD
  ) {
    return { x: item.x, y: item.y };
  }

  const position = presentation.positions.get(item.id);
  if (!position) {
    throw new Error(
      `Missing ${presentation.mode} position for item ${item.id}`,
    );
  }
  return position;
}

export function resolvePresentationConnections(
  presentation,
  boardConnections,
) {
  if (
    !presentation
    || presentation.mode === WORKSPACE_VIEW_MODES.BOARD
  ) {
    return boardConnections;
  }

  if (!presentation.connections) {
    throw new Error(
      `Missing ${presentation.mode} connections`,
    );
  }

  return presentation.connections;
}
