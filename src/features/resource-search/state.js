export function createResourceSearchState(requestId = 0, status = 'idle') {
  return {
    requestId,
    status,
    results: [],
    unavailableSources: [],
    error: null,
    completedAt: null,
    refreshing: false,
  };
}

export function startResourceSearch(state, requestId) {
  if (state.requestId !== requestId) return state;
  return {
    ...state,
    status: 'loading',
  };
}

export function finishResourceSearch(
  state,
  requestId,
  payload,
  completedAt = Date.now(),
) {
  if (state.requestId !== requestId) return state;
  return {
    ...state,
    status: 'success',
    results: payload.results ?? [],
    unavailableSources: payload.unavailable_sources ?? [],
    error: null,
    completedAt,
    refreshing: false,
  };
}

export function failResourceSearch(state, requestId, error) {
  if (state.requestId !== requestId) return state;
  if (state.refreshing && state.results.length) {
    return {
      ...state,
      status: 'success',
      refreshing: false,
    };
  }
  return {
    ...state,
    status: 'error',
    results: [],
    unavailableSources: error.payload?.unavailable_sources ?? [],
    error,
    refreshing: false,
  };
}

export function refreshResourceSearch(state) {
  return {
    ...state,
    requestId: state.requestId + 1,
    refreshing: true,
    error: null,
  };
}

export function upsertResourceSearchResult(state, resource) {
  return {
    ...state,
    status: 'success',
    results: [
      resource,
      ...state.results.filter((item) => !(
        item.kind === resource.kind
        && item.resource_id === resource.resource_id
      )),
    ],
    error: null,
  };
}
