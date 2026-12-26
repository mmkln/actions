export const WORKSPACE_VIEW_MODES = Object.freeze({
  BOARD: 'board',
  UPSTREAM: 'upstream',
  ACTION: 'action',
  DEPENDENCIES: 'dependencies',
  REQUIREMENTS: 'requirements',
});

export function createWorkspaceView() {
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.BOARD,
    rootItemId: null,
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

export function openActionView(rootActionId, actionId = rootActionId) {
  if (!rootActionId) throw new Error('Action workspace requires a root');
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.ACTION,
    rootActionId,
    actionId: actionId || rootActionId,
  });
}

export function openRequirementsView(requirementId = null) {
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.REQUIREMENTS,
    requirementId: requirementId || null,
  });
}

export function parseWorkspaceView(locationLike) {
  const params = new URLSearchParams(locationLike?.search ?? '');
  if (params.get('view') === WORKSPACE_VIEW_MODES.REQUIREMENTS) {
    const achievement = params.get('achievement');
    return openRequirementsView(achievement ? 'achievement:' + achievement : params.get('requirement'));
  }
  if (params.get('view') === WORKSPACE_VIEW_MODES.DEPENDENCIES) {
    return openDependenciesView(params.get('action'));
  }
  if (params.get('view') === WORKSPACE_VIEW_MODES.ACTION) {
    const root = params.get('root');
    return root ? openActionView(root, params.get('action')) : createWorkspaceView();
  }
  if (['decomposition', 'sequence'].includes(params.get('view'))) {
    return Object.freeze({ mode: WORKSPACE_VIEW_MODES.ACTION, legacyItemId: params.get('item') });
  }
  if (params.get('view') === WORKSPACE_VIEW_MODES.UPSTREAM) {
    return openUpstreamView();
  }
  return createWorkspaceView();
}

export function workspaceViewUrl(locationLike, view) {
  const url = new URL(locationLike?.href ?? String(locationLike));
  url.searchParams.delete('root');
  url.searchParams.delete('action');
  url.searchParams.delete('requirement');
  url.searchParams.delete('achievement');
  if (view?.mode === WORKSPACE_VIEW_MODES.REQUIREMENTS) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.REQUIREMENTS);
    url.searchParams.delete('item');
    if (view.requirementId?.startsWith('achievement:')) {
      url.searchParams.set('achievement', view.requirementId.slice('achievement:'.length));
    } else if (view.requirementId) url.searchParams.set('requirement', view.requirementId);
  } else if (view?.mode === WORKSPACE_VIEW_MODES.ACTION) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.ACTION);
    url.searchParams.delete('item');
    url.searchParams.set('root', view.rootActionId);
    if (view.actionId !== view.rootActionId) url.searchParams.set('action', view.actionId);
  } else if (view?.mode === WORKSPACE_VIEW_MODES.DEPENDENCIES) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.DEPENDENCIES);
    url.searchParams.delete('item');
    if (view.actionId) url.searchParams.set('action', view.actionId);
  } else if (view?.mode === WORKSPACE_VIEW_MODES.UPSTREAM) {
    url.searchParams.set('view', WORKSPACE_VIEW_MODES.UPSTREAM);
    url.searchParams.delete('item');
  } else {
    url.searchParams.delete('view');
    url.searchParams.delete('item');
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
