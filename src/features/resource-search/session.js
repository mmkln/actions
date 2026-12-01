import {
  createResourceSearchState,
  failResourceSearch,
  finishResourceSearch,
  refreshResourceSearch,
  startResourceSearch,
  upsertResourceSearchResult,
} from './state.js';

const DEFAULT_TTL_MS = 60_000;
const DEFAULT_DEBOUNCE_MS = 180;

function normalizedCriteria({ query = '', kinds = [] } = {}) {
  return {
    query: String(query).trim(),
    kinds: [...kinds],
  };
}

function sameCriteria(left, right) {
  return (
    left.query === right.query
    && left.kinds.length === right.kinds.length
    && left.kinds.every((kind, index) => kind === right.kinds[index])
  );
}

export function createResourceSearchSession({
  catalogApi,
  onChange = () => {},
  debounceMs = DEFAULT_DEBOUNCE_MS,
  ttlMs = DEFAULT_TTL_MS,
  now = () => Date.now(),
}) {
  let state = createResourceSearchState();
  let criteria = normalizedCriteria();
  let timer = null;
  let requestController = null;

  function publish() {
    onChange(state);
  }

  function cancel() {
    window.clearTimeout(timer);
    timer = null;
    requestController?.abort();
    requestController = null;
  }

  async function run({ requestId, background = false }) {
    if (state.requestId !== requestId) return;
    if (!background) {
      state = startResourceSearch(state, requestId);
      publish();
    }

    const controller = new AbortController();
    requestController = controller;
    try {
      const payload = await catalogApi.search({
        query: criteria.query,
        kinds: criteria.kinds,
        signal: controller.signal,
      });
      state = finishResourceSearch(state, requestId, payload, now());
    } catch (error) {
      if (controller.signal.aborted || error.name === 'AbortError') return;
      state = failResourceSearch(state, requestId, error);
    } finally {
      if (requestController === controller) requestController = null;
    }
    publish();
  }

  function execute({ immediate = false, background = false } = {}) {
    const requestId = state.requestId;
    const task = () => void run({ requestId, background });
    if (immediate) task();
    else timer = window.setTimeout(task, debounceMs);
  }

  function setCriteria(nextCriteria, {
    immediate = false,
    background = false,
    force = false,
  } = {}) {
    const next = normalizedCriteria(nextCriteria);
    if (!force && sameCriteria(criteria, next)) return false;

    cancel();
    criteria = next;
    state = createResourceSearchState(state.requestId + 1, 'debouncing');
    publish();
    execute({ immediate, background });
    return true;
  }

  function refresh({ background = true } = {}) {
    cancel();
    state = refreshResourceSearch(state);
    publish();
    execute({ immediate: true, background });
  }

  function ensureFresh(nextCriteria) {
    const next = normalizedCriteria(nextCriteria);
    if (!sameCriteria(criteria, next)) {
      setCriteria(next, { immediate: true });
      return;
    }

    const neverLoaded = ['idle', 'debouncing', 'loading'].includes(state.status);
    const failedWithoutResults = state.status === 'error' && !state.results.length;
    const stale = state.completedAt !== null
      && now() - state.completedAt > ttlMs;

    if (neverLoaded || failedWithoutResults) {
      setCriteria(next, { immediate: true, force: true });
    } else if (stale && !state.refreshing) {
      refresh({ background: true });
    }
  }

  function upsert(resource) {
    state = upsertResourceSearchResult(state, resource);
    publish();
  }

  function reset() {
    cancel();
    criteria = normalizedCriteria();
    state = createResourceSearchState();
    publish();
  }

  function destroy() {
    cancel();
  }

  return Object.freeze({
    cancel,
    destroy,
    ensureFresh,
    getCriteria: () => ({ ...criteria, kinds: [...criteria.kinds] }),
    getSnapshot: () => state,
    refresh,
    reset,
    setCriteria,
    upsert,
  });
}
