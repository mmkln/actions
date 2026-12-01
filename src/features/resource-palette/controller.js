import {
  CARD_TYPE_CONFIG,
  SEARCHABLE_CARD_TYPES,
} from '../../domain/card-types.js';
import { getResourceCreationOptions } from '../../domain/resource-creation.js';
import { resourceSearchFilter } from '../../domain/resource-search-filters.js';
import {
  buildResourcePaletteCommands,
  moveResourceCommandSelection,
  normalizeResourceCommandSelection,
} from './commands.js';
import {
  RESOURCE_PALETTE_SCREENS,
  RESOURCE_PLACEMENT_INTENTS,
  beginResourceCreation,
  beginResourcePlacement,
  cancelResourcePlacement,
  changeResourceFilter,
  changeResourceQuery,
  chooseResourceKind,
  clearRecentPlacement,
  closeResourcePalette,
  completeResourcePalettePlacement,
  createResourcePaletteState,
  failResourceAction,
  failResourceSearch,
  finishResourceSearch,
  openResourcePalette,
  refreshResourceSearch,
  returnFromResourceCreation,
  selectResourceCommand,
  setResourcePaletteScroll,
  startResourceSearch,
} from './state.js';
import { createResourcePaletteView } from './view.js';

const SEARCH_TTL_MS = 60_000;
const SEARCH_DEBOUNCE_MS = 180;
const RECENT_PLACEMENT_MS = 1_200;

function resourceKey(resource) {
  return `${resource.kind}:${resource.resource_id}`;
}

export function createResourcePalette({
  host,
  catalogApi,
  getContext,
  onOpen = () => {},
  createView = createResourcePaletteView,
  now = () => Date.now(),
  debounceMs = SEARCH_DEBOUNCE_MS,
}) {
  let state = createResourcePaletteState();
  let context = null;
  let disabled = true;
  let searchTimer = null;
  let searchController = null;
  let recentTimer = null;

  const view = createView(host, {
    onOpen: open,
    onClose: () => close(),
    onClearLauncher: clearLauncherQuery,
    onEscape: escape,
    onBack: back,
    onQuery: setQuery,
    onFilter: setFilter,
    onScroll: rememberScroll,
    onSelect: selectCommand,
    onMove: moveSelection,
    onActivate: activate,
    onCreate: createAndPlace,
  });

  function allowedKinds() {
    return context?.allowedKinds?.length
      ? context.allowedKinds
      : SEARCHABLE_CARD_TYPES;
  }

  function activeKinds() {
    const filterKinds = resourceSearchFilter(state.activeFilter).kinds;
    const requested = filterKinds.length ? filterKinds : SEARCHABLE_CARD_TYPES;
    const allowed = new Set(allowedKinds());
    return requested.filter((kind) => allowed.has(kind));
  }

  function creationOptions() {
    const allowed = new Set(allowedKinds());
    return getResourceCreationOptions({ title: state.query })
      .filter(({ kind }) => allowed.has(kind));
  }

  function isAdded(resource) {
    return context?.isAdded(resource) === true;
  }

  function commands() {
    return buildResourcePaletteCommands({
      results: state.search.results,
      isAdded,
      canCreate: creationOptions().some(({ canCreate }) => canCreate),
    });
  }

  function reconcileSelection() {
    const selected = normalizeResourceCommandSelection(
      commands(),
      state.selectedCommandKey,
    );
    state = selectResourceCommand(state, selected);
  }

  function statusText() {
    if (state.actionError) return state.actionError.message;
    if (state.search.status === 'debouncing' || state.search.status === 'loading') {
      return 'Searching…';
    }
    if (state.search.status === 'error') return state.search.error.message;
    if (state.search.unavailableSources.length) {
      return 'Some sources are temporarily unavailable.';
    }
    if (state.search.status === 'success' && !state.search.results.length) {
      return 'No matching resources.';
    }
    return '';
  }

  function render() {
    reconcileSelection();
    const availableCommands = commands();
    const activeCommand = availableCommands.find(
      ({ key }) => key === state.selectedCommandKey,
    ) ?? null;
    const busy = Boolean(
      state.placement.pendingKey
      || state.creation.status === 'saving',
    );
    view.render({
      ...state,
      disabled,
      busy,
      statusText: statusText(),
      results: state.search.results,
      canCreate: creationOptions().some(({ canCreate }) => canCreate),
      creationOptions: creationOptions(),
      selectedKind: state.creation.selectedKind,
      pendingKey: state.placement.pendingKey,
      recentKey: state.placement.recentKey,
      isAdded,
      showFilters: context?.showFilters !== false && allowedKinds().length > 1,
      addedLabel: context?.addedLabel ?? 'Added',
      placeLabel: context?.placeLabel ?? ((resource) => `Add ${resource.title} to canvas`),
      primaryLabel: activeCommand?.type === 'place-existing' ? 'Place' : 'Choose type',
    });
  }

  function abortSearch() {
    window.clearTimeout(searchTimer);
    searchTimer = null;
    searchController?.abort();
    searchController = null;
  }

  async function runSearch({ requestId, query, kinds, background = false }) {
    if (state.search.requestId !== requestId) return;
    if (!background) {
      state = startResourceSearch(state, requestId);
      render();
    }
    const controller = new AbortController();
    searchController = controller;
    try {
      const payload = await catalogApi.search({
        query,
        kinds,
        signal: controller.signal,
      });
      state = finishResourceSearch(state, requestId, payload, now());
    } catch (error) {
      if (controller.signal.aborted || error.name === 'AbortError') return;
      state = failResourceSearch(state, requestId, error);
    } finally {
      if (searchController === controller) searchController = null;
    }
    render();
  }

  function queueSearch({ immediate = false, background = false } = {}) {
    abortSearch();
    const requestId = state.search.requestId;
    const query = state.query.trim();
    const kinds = activeKinds();
    const execute = () => void runSearch({ requestId, query, kinds, background });
    render();
    if (immediate) execute();
    else searchTimer = window.setTimeout(execute, debounceMs);
  }

  function revalidateSearch() {
    state = refreshResourceSearch(state);
    queueSearch({ immediate: true, background: true });
  }

  function open() {
    if (disabled) return;
    const nextContext = getContext();
    if (!nextContext) return;
    const contextChanged = context?.key !== nextContext.key;
    context = nextContext;
    state = openResourcePalette(state, context.key);
    if (contextChanged) state = changeResourceQuery(state, state.query);
    onOpen();
    render();

    const neverLoaded = ['idle', 'debouncing', 'loading'].includes(state.search.status);
    const failedWithoutResults = state.search.status === 'error'
      && !state.search.results.length;
    const stale = state.search.completedAt !== null
      && now() - state.search.completedAt > SEARCH_TTL_MS;
    if (contextChanged || neverLoaded || failedWithoutResults) {
      queueSearch({ immediate: true });
    } else if (stale && !state.search.refreshing) {
      revalidateSearch();
    }
    view.focusSearch();
  }

  function close({ restoreFocus = true } = {}) {
    if (!state.open) return;
    state = setResourcePaletteScroll(state, view.readScrollTop());
    state = closeResourcePalette(state);
    abortSearch();
    render();
    if (restoreFocus) view.focusLauncher();
  }

  function escape() {
    if (state.screen === RESOURCE_PALETTE_SCREENS.CHOOSE_TYPE) back();
    else close();
  }

  function back() {
    state = returnFromResourceCreation(state);
    render();
    view.focusSearch();
  }

  function setQuery(query) {
    state = changeResourceQuery(state, query);
    queueSearch();
    view.focusSearch();
  }

  function clearLauncherQuery() {
    if (!state.query) return;
    abortSearch();
    state = changeResourceQuery(state, '');
    render();
    view.focusLauncher();
  }

  function setFilter(filter) {
    const nextState = changeResourceFilter(state, filter);
    if (nextState === state) return;
    state = nextState;
    queueSearch({ immediate: true });
  }

  function rememberScroll(scrollTop) {
    state = setResourcePaletteScroll(state, scrollTop);
  }

  function selectCommand(key) {
    if (!commands().some((command) => command.key === key)) return;
    state = setResourcePaletteScroll(state, view.readScrollTop());
    state = selectResourceCommand(state, key);
    view.setSelectedCommand(key);
  }

  function moveSelection(direction) {
    state = setResourcePaletteScroll(state, view.readScrollTop());
    state = selectResourceCommand(
      state,
      moveResourceCommandSelection(commands(), state.selectedCommandKey, direction),
    );
    view.setSelectedCommand(state.selectedCommandKey);
    view.scrollSelectedIntoView();
  }

  function activate(key = state.selectedCommandKey) {
    const command = commands().find((candidate) => candidate.key === key);
    if (!command) return;
    state = setResourcePaletteScroll(state, view.readScrollTop());
    if (command.type === 'place-existing') {
      void placeExisting(command.resource);
      return;
    }
    state = beginResourceCreation(state);
    render();
    view.focusFirstType();
  }

  function scheduleRecentClear(key) {
    window.clearTimeout(recentTimer);
    recentTimer = window.setTimeout(() => {
      state = clearRecentPlacement(state, key);
      render();
    }, RECENT_PLACEMENT_MS);
  }

  async function placeExisting(resource) {
    if (!context || state.placement.pendingKey || state.creation.status === 'saving') return;
    const key = resourceKey(resource);
    state = beginResourcePlacement(state, key);
    render();
    try {
      await context.place(resource);
      state = completeResourcePalettePlacement(
        state,
        RESOURCE_PLACEMENT_INTENTS.EXISTING,
        key,
      );
      scheduleRecentClear(key);
    } catch (error) {
      state = failResourceAction(cancelResourcePlacement(state), error);
    }
    render();
  }

  async function createAndPlace(kind) {
    if (!context || state.placement.pendingKey || state.creation.status === 'saving') return;
    const proposal = creationOptions().find((option) => option.kind === kind);
    if (!proposal?.canCreate) return;
    state = chooseResourceKind(state, kind);
    render();
    let resource = null;
    try {
      const payload = await catalogApi.create({
        kind: proposal.kind,
        title: proposal.title,
        parent: null,
      });
      resource = payload.resource;
      state = beginResourcePlacement(state, resourceKey(resource));
      render();
      await context.place(resource);
      const key = resourceKey(resource);
      state = completeResourcePalettePlacement(
        state,
        RESOURCE_PLACEMENT_INTENTS.CREATED,
        key,
      );
      scheduleRecentClear(key);
      if (state.open) queueSearch({ immediate: true });
      else render();
    } catch (error) {
      const message = resource
        ? new Error(
            `Created in ${CARD_TYPE_CONFIG[resource.kind].sourceLabel}, but couldn’t place it on the canvas. Try again.`,
          )
        : error;
      state = failResourceAction(state, message, { resource });
      render();
      if (state.screen === RESOURCE_PALETTE_SCREENS.SEARCH) view.focusSearch();
    }
  }

  function setDisabled(nextDisabled) {
    if (disabled === Boolean(nextDisabled)) return;
    disabled = Boolean(nextDisabled);
    render();
  }

  function reset() {
    abortSearch();
    window.clearTimeout(recentTimer);
    recentTimer = null;
    state = createResourcePaletteState();
    context = null;
    render();
  }

  function destroy() {
    abortSearch();
    window.clearTimeout(recentTimer);
    view.destroy();
  }

  render();

  return Object.freeze({
    open,
    close,
    refresh: render,
    reset,
    destroy,
    setDisabled,
    isOpen: () => state.open,
  });
}
