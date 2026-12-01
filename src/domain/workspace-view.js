export const WORKSPACE_VIEW_MODES = Object.freeze({
  BOARD: 'board',
  DECOMPOSITION: 'decomposition',
});

export function createWorkspaceView() {
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.BOARD,
    rootItemId: null,
  });
}

export function openDecompositionView(rootItemId) {
  if (!rootItemId) return createWorkspaceView();
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.DECOMPOSITION,
    rootItemId: String(rootItemId),
  });
}

export function parseWorkspaceView(locationLike) {
  const params = new URLSearchParams(locationLike?.search ?? '');
  return params.get('view') === WORKSPACE_VIEW_MODES.DECOMPOSITION
    ? openDecompositionView(params.get('item'))
    : createWorkspaceView();
}

export function workspaceViewUrl(locationLike, view) {
  const url = new URL(locationLike?.href ?? String(locationLike));
  if (view?.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION && view.rootItemId) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.DECOMPOSITION);
    url.searchParams.set('item', view.rootItemId);
  } else {
    url.searchParams.delete('view');
    url.searchParams.delete('item');
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
