export function createDecompositionStepPickerState() {
  return {
    open: false,
    parentId: null,
    query: '',
    selectedKey: null,
    pendingKey: null,
    recentKey: null,
    scrollTop: 0,
    error: null,
  };
}

export function openDecompositionStepPicker(state, parentId) {
  const session = state.parentId === parentId
    ? state
    : createDecompositionStepPickerState();
  return {
    ...session,
    open: true,
    parentId,
    selectedKey: null,
    pendingKey: null,
    error: null,
  };
}

export function closeDecompositionStepPicker(state) {
  return {
    ...state,
    open: false,
    selectedKey: null,
    pendingKey: null,
    error: null,
  };
}

export function changeDecompositionStepQuery(state, query) {
  return {
    ...state,
    query,
    selectedKey: null,
    scrollTop: 0,
    error: null,
  };
}

export function selectDecompositionStepCommand(state, selectedKey) {
  if (state.selectedKey === selectedKey) return state;
  return { ...state, selectedKey };
}

export function setDecompositionStepScroll(state, scrollTop) {
  if (state.scrollTop === scrollTop) return state;
  return { ...state, scrollTop };
}

export function beginDecompositionStepAction(state, pendingKey) {
  return {
    ...state,
    pendingKey,
    error: null,
  };
}

export function completeDecompositionStepAction(state, recentKey) {
  return {
    ...state,
    query: '',
    selectedKey: null,
    pendingKey: null,
    recentKey,
    scrollTop: 0,
    error: null,
  };
}

export function failDecompositionStepAction(state, error) {
  return {
    ...state,
    pendingKey: null,
    error,
  };
}

export function clearDecompositionStepRecent(state, key) {
  if (state.recentKey !== key) return state;
  return { ...state, recentKey: null };
}
