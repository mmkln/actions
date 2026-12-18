export const WORKSPACE_VIEW_MODES = Object.freeze({
  BOARD: 'board',
  DECOMPOSITION: 'decomposition',
  SEQUENCE: 'sequence',
  UPSTREAM: 'upstream',
  DEPENDENCIES: 'dependencies',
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

export function openSequenceView(rootItemId) {
  if (!rootItemId) return createWorkspaceView();
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.SEQUENCE,
    rootItemId: String(rootItemId),
  });
}

export function openUpstreamView() {
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.UPSTREAM,
    rootItemId: null,
  });
}

export function openDependenciesView(actionId = null) {
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.DEPENDENCIES,
    actionId: actionId || null,
  });
}

export function parseWorkspaceView(locationLike) {
  const params = new URLSearchParams(locationLike?.search ?? '');
  if (params.get('view') === WORKSPACE_VIEW_MODES.DEPENDENCIES) {
    return openDependenciesView(params.get('action'));
  }
  if (params.get('view') === WORKSPACE_VIEW_MODES.DECOMPOSITION) {
    return openDecompositionView(params.get('item'));
  }
  if (params.get('view') === WORKSPACE_VIEW_MODES.SEQUENCE) {
    return openSequenceView(params.get('item'));
  }
  if (params.get('view') === WORKSPACE_VIEW_MODES.UPSTREAM) {
    return openUpstreamView();
  }
  return createWorkspaceView();
}

export function workspaceViewUrl(locationLike, view) {
  const url = new URL(locationLike?.href ?? String(locationLike));
  url.searchParams.delete('action');
  if (view?.mode === WORKSPACE_VIEW_MODES.DEPENDENCIES) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.DEPENDENCIES);
    url.searchParams.delete('item');
    if (view.actionId) url.searchParams.set('action', view.actionId);
  } else if (view?.mode === WORKSPACE_VIEW_MODES.DECOMPOSITION && view.rootItemId) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.DECOMPOSITION);
    url.searchParams.set('item', view.rootItemId);
  } else if (view?.mode === WORKSPACE_VIEW_MODES.SEQUENCE && view.rootItemId) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.SEQUENCE);
    url.searchParams.set('item', view.rootItemId);
  } else if (view?.mode === WORKSPACE_VIEW_MODES.UPSTREAM) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.UPSTREAM);
    url.searchParams.delete('item');
  } else {
    url.searchParams.delete('view');
    url.searchParams.delete('item');
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
