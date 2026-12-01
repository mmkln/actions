export const RESOURCE_PALETTE_SCREENS = Object.freeze({
  SEARCH: 'search',
  CHOOSE_TYPE: 'choose-type',
});

export const RESOURCE_PLACEMENT_INTENTS = Object.freeze({
  EXISTING: 'existing',
  CREATED: 'created',
});

function emptySearchState(requestId = 0, status = 'idle') {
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

export function createResourcePaletteState() {
  return {
    open: false,
    screen: RESOURCE_PALETTE_SCREENS.SEARCH,
    contextKey: null,
    query: '',
    activeFilter: 'all',
    selectedCommandKey: null,
    scrollTop: 0,
    search: emptySearchState(),
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    placement: {
      pendingKey: null,
      recentKey: null,
    },
    actionError: null,
  };
}

export function openResourcePalette(state, contextKey) {
  return {
    ...state,
    open: true,
    screen: RESOURCE_PALETTE_SCREENS.SEARCH,
    contextKey,
    selectedCommandKey: null,
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    actionError: null,
  };
}

export function closeResourcePalette(state) {
  return {
    ...state,
    open: false,
    screen: RESOURCE_PALETTE_SCREENS.SEARCH,
    selectedCommandKey: null,
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    actionError: null,
  };
}

export function changeResourceQuery(state, query) {
  return {
    ...state,
    screen: RESOURCE_PALETTE_SCREENS.SEARCH,
    query,
    selectedCommandKey: null,
    scrollTop: 0,
    search: emptySearchState(state.search.requestId + 1, 'debouncing'),
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    actionError: null,
  };
}

export function changeResourceFilter(state, activeFilter) {
  if (state.activeFilter === activeFilter) return state;
  return {
    ...state,
    activeFilter,
    selectedCommandKey: null,
    scrollTop: 0,
    search: emptySearchState(state.search.requestId + 1, 'debouncing'),
    actionError: null,
  };
}

export function setResourcePaletteScroll(state, scrollTop) {
  if (state.scrollTop === scrollTop) return state;
  return { ...state, scrollTop };
}

export function selectResourceCommand(state, selectedCommandKey) {
  if (state.selectedCommandKey === selectedCommandKey) return state;
  return { ...state, selectedCommandKey };
}

export function startResourceSearch(state, requestId) {
  if (state.search.requestId !== requestId) return state;
  return {
    ...state,
    search: {
      ...state.search,
      status: 'loading',
    },
  };
}

export function finishResourceSearch(
  state,
  requestId,
  payload,
  completedAt = Date.now(),
) {
  if (state.search.requestId !== requestId) return state;
  return {
    ...state,
    search: {
      ...state.search,
      status: 'success',
      results: payload.results ?? [],
      unavailableSources: payload.unavailable_sources ?? [],
      error: null,
      completedAt,
      refreshing: false,
    },
  };
}

export function failResourceSearch(state, requestId, error) {
  if (state.search.requestId !== requestId) return state;
  if (state.search.refreshing && state.search.results.length) {
    return {
      ...state,
      search: {
        ...state.search,
        status: 'success',
        refreshing: false,
      },
    };
  }
  return {
    ...state,
    search: {
      ...state.search,
      status: 'error',
      results: [],
      unavailableSources: error.payload?.unavailable_sources ?? [],
      error,
      refreshing: false,
    },
  };
}

export function refreshResourceSearch(state) {
  return {
    ...state,
    search: {
      ...state.search,
      requestId: state.search.requestId + 1,
      refreshing: true,
      error: null,
    },
  };
}

export function beginResourceCreation(state) {
  return {
    ...state,
    screen: RESOURCE_PALETTE_SCREENS.CHOOSE_TYPE,
    selectedCommandKey: null,
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    actionError: null,
  };
}

export function chooseResourceKind(state, kind) {
  return {
    ...state,
    creation: {
      selectedKind: kind,
      status: 'saving',
    },
    actionError: null,
  };
}

export function returnFromResourceCreation(state) {
  return {
    ...state,
    screen: RESOURCE_PALETTE_SCREENS.SEARCH,
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    actionError: null,
  };
}

export function beginResourcePlacement(state, key) {
  return {
    ...state,
    placement: {
      ...state.placement,
      pendingKey: key,
    },
    actionError: null,
  };
}

export function cancelResourcePlacement(state) {
  return {
    ...state,
    creation: {
      ...state.creation,
      status: 'idle',
    },
    placement: {
      ...state.placement,
      pendingKey: null,
    },
  };
}

export function completeResourcePalettePlacement(state, intent, key) {
  const completedState = {
    ...state,
    screen: RESOURCE_PALETTE_SCREENS.SEARCH,
    selectedCommandKey: null,
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    placement: {
      pendingKey: null,
      recentKey: key,
    },
    actionError: null,
  };

  if (intent === RESOURCE_PLACEMENT_INTENTS.EXISTING) {
    return completedState;
  }
  if (intent !== RESOURCE_PLACEMENT_INTENTS.CREATED) {
    throw new TypeError(`Unknown resource placement intent: ${intent}`);
  }
  return {
    ...completedState,
    query: '',
    scrollTop: 0,
    search: emptySearchState(state.search.requestId + 1, 'debouncing'),
  };
}

export function clearRecentPlacement(state, key) {
  if (state.placement.recentKey !== key) return state;
  return {
    ...state,
    placement: {
      ...state.placement,
      recentKey: null,
    },
  };
}

export function failResourceAction(state, error, {
  resource = null,
} = {}) {
  const nextResults = resource
    ? [
        resource,
        ...state.search.results.filter((item) => !(
          item.kind === resource.kind
          && item.resource_id === resource.resource_id
        )),
      ]
    : state.search.results;
  return {
    ...state,
    screen: resource ? RESOURCE_PALETTE_SCREENS.SEARCH : state.screen,
    selectedCommandKey: resource
      ? `${resource.kind}:${resource.resource_id}`
      : state.selectedCommandKey,
    creation: {
      selectedKind: null,
      status: 'idle',
    },
    placement: {
      ...state.placement,
      pendingKey: null,
    },
    search: resource
      ? {
          ...state.search,
          status: 'success',
          results: nextResults,
          error: null,
        }
      : state.search,
    actionError: error,
  };
}
