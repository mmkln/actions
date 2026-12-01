import { CARD_TYPES } from '../../domain/card-types.js';
import { getQuickActionProposal } from '../../domain/resource-creation.js';
import { createResourceSearchSession } from '../resource-search/session.js';
import {
  beginDecompositionStepAction,
  changeDecompositionStepQuery,
  clearDecompositionStepRecent,
  closeDecompositionStepPicker,
  completeDecompositionStepAction,
  createDecompositionStepPickerState,
  failDecompositionStepAction,
  openDecompositionStepPicker,
  selectDecompositionStepCommand,
  setDecompositionStepScroll,
} from './state.js';
import { createDecompositionStepPickerView } from './view.js';

const RECENT_ACTION_MS = 1_200;

function resourceKey(resource) {
  return `${resource.kind}:${resource.resource_id}`;
}

function normalizedSelection(commands, selectedKey) {
  const selectable = commands.filter(({ disabled }) => !disabled);
  return selectable.some(({ key }) => key === selectedKey)
    ? selectedKey
    : selectable[0]?.key ?? null;
}

function movedSelection(commands, selectedKey, direction) {
  const selectable = commands.filter(({ disabled }) => !disabled);
  if (!selectable.length) return null;
  const currentIndex = selectable.findIndex(({ key }) => key === selectedKey);
  const nextIndex = currentIndex < 0
    ? 0
    : (currentIndex + direction + selectable.length) % selectable.length;
  return selectable[nextIndex].key;
}

export function createDecompositionStepPicker({
  host,
  catalogApi,
  isStep,
  onAddStep,
  onOpen = () => {},
  onClose = () => {},
  createView = createDecompositionStepPickerView,
  debounceMs = 180,
  now = () => Date.now(),
}) {
  let state = createDecompositionStepPickerState();
  let searchState = null;
  let disabled = true;
  let recentTimer = null;

  const view = createView(host, {
    onActivate: activate,
    onClear: () => setQuery(''),
    onClose: () => close(),
    onMove: moveSelection,
    onQuery: setQuery,
    onScroll: rememberScroll,
    onSelect: selectCommand,
  });

  const search = createResourceSearchSession({
    catalogApi,
    debounceMs,
    now,
    onChange(nextSearchState) {
      searchState = nextSearchState;
      render();
    },
  });
  searchState = search.getSnapshot();

  function proposal() {
    return getQuickActionProposal({ title: state.query });
  }

  function existingCommands() {
    return (searchState?.results ?? [])
      .filter(({ kind }) => kind === CARD_TYPES.ACTION)
      .map((resource) => {
        const key = resourceKey(resource);
        return {
          key,
          type: 'add-existing',
          resource,
          added: isStep(state.parentId, resource),
          pending: state.pendingKey === key,
          recent: state.recentKey === key,
          disabled: isStep(state.parentId, resource),
        };
      });
  }

  function createCommand() {
    const action = proposal();
    if (!action?.canCreate) return null;
    return {
      key: 'create-action',
      type: 'create-action',
      proposal: action,
      disabled: false,
    };
  }

  function commands() {
    const create = createCommand();
    return [...existingCommands(), ...(create ? [create] : [])];
  }

  function reconcileSelection() {
    state = selectDecompositionStepCommand(
      state,
      normalizedSelection(commands(), state.selectedKey),
    );
  }

  function statusText() {
    if (state.error) return state.error.message;
    if (searchState?.status === 'debouncing' || searchState?.status === 'loading') {
      return 'Searching…';
    }
    if (searchState?.status === 'error') return searchState.error.message;
    if (searchState?.unavailableSources.length) {
      return 'Some Action sources are temporarily unavailable.';
    }
    if (
      searchState?.status === 'success'
      && !searchState.results.length
      && !createCommand()
    ) {
      return state.query ? 'No matching Actions.' : 'No Actions available.';
    }
    return '';
  }

  function render() {
    reconcileSelection();
    view.render({
      open: state.open,
      disabled,
      busy: Boolean(state.pendingKey),
      query: state.query,
      selectedKey: state.selectedKey,
      scrollTop: state.scrollTop,
      statusText: statusText(),
      existingCommands: existingCommands(),
      createCommand: createCommand(),
    });
  }

  function open({ parentId }) {
    if (disabled || !parentId) return;
    const parentChanged = state.parentId !== parentId;
    state = openDecompositionStepPicker(state, parentId);
    if (parentChanged) search.reset();
    onOpen();
    render();
    search.ensureFresh({
      query: state.query,
      kinds: [CARD_TYPES.ACTION],
    });
    view.focusSearch();
  }

  function close({ restoreFocus = true } = {}) {
    if (!state.open) return;
    state = setDecompositionStepScroll(state, view.readScrollTop());
    state = closeDecompositionStepPicker(state);
    search.cancel();
    render();
    if (restoreFocus) onClose();
  }

  function setQuery(query) {
    state = changeDecompositionStepQuery(state, query);
    render();
    search.setCriteria({
      query: state.query,
      kinds: [CARD_TYPES.ACTION],
    });
    view.focusSearch();
  }

  function rememberScroll(scrollTop) {
    state = setDecompositionStepScroll(state, scrollTop);
  }

  function selectCommand(key) {
    if (!commands().some((command) => command.key === key && !command.disabled)) return;
    state = setDecompositionStepScroll(state, view.readScrollTop());
    state = selectDecompositionStepCommand(state, key);
  }

  function moveSelection(direction) {
    state = setDecompositionStepScroll(state, view.readScrollTop());
    state = selectDecompositionStepCommand(
      state,
      movedSelection(commands(), state.selectedKey, direction),
    );
    render();
    view.scrollSelectedIntoView();
  }

  function activate(key = state.selectedKey) {
    const command = commands().find((candidate) => (
      candidate.key === key && !candidate.disabled
    ));
    if (!command || state.pendingKey) return;
    state = setDecompositionStepScroll(state, view.readScrollTop());
    if (command.type === 'add-existing') {
      void addExisting(command.resource);
    } else if (command.type === 'create-action') {
      void createAndAdd(command.proposal);
    }
  }

  function scheduleRecentClear(key) {
    window.clearTimeout(recentTimer);
    recentTimer = window.setTimeout(() => {
      state = clearDecompositionStepRecent(state, key);
      render();
    }, RECENT_ACTION_MS);
  }

  function completeAction(key) {
    state = completeDecompositionStepAction(state, key);
    search.setCriteria(
      { query: '', kinds: [CARD_TYPES.ACTION] },
      { immediate: true, force: true },
    );
    scheduleRecentClear(key);
    view.focusSearch();
  }

  async function addExisting(resource) {
    const key = resourceKey(resource);
    state = beginDecompositionStepAction(state, key);
    render();
    try {
      await onAddStep(state.parentId, resource);
      completeAction(key);
    } catch (error) {
      state = failDecompositionStepAction(state, error);
      render();
      view.focusSearch();
    }
  }

  async function createAndAdd(actionProposal) {
    state = beginDecompositionStepAction(state, 'create-action');
    render();
    let resource = null;
    try {
      const payload = await catalogApi.create({
        kind: CARD_TYPES.ACTION,
        title: actionProposal.title,
        parent: null,
      });
      resource = payload.resource;
      search.upsert(resource);
      await onAddStep(state.parentId, resource);
      completeAction(resourceKey(resource));
    } catch (error) {
      const message = resource
        ? new Error('Action was created, but couldn’t be added as a step. Try again.')
        : error;
      state = failDecompositionStepAction(state, message);
      render();
      view.focusSearch();
    }
  }

  function setDisabled(nextDisabled) {
    disabled = Boolean(nextDisabled);
    render();
  }

  function refresh() {
    render();
  }

  function reset() {
    window.clearTimeout(recentTimer);
    recentTimer = null;
    state = createDecompositionStepPickerState();
    search.reset();
  }

  function destroy() {
    window.clearTimeout(recentTimer);
    search.destroy();
    view.destroy();
  }

  render();

  return Object.freeze({
    close,
    destroy,
    isOpen: () => state.open,
    open,
    refresh,
    reset,
    setDisabled,
  });
}
