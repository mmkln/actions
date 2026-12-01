export const UPSTREAM_STAGES = Object.freeze([
  Object.freeze({ id: 'inbox', label: 'Inbox' }),
  Object.freeze({ id: 'explore', label: 'Explore' }),
  Object.freeze({ id: 'shape', label: 'Shape' }),
  Object.freeze({ id: 'ready', label: 'Ready' }),
]);

export function createUpstreamState() {
  return {
    items: [],
    loaded: false,
    loading: false,
    error: null,
    query: '',
  };
}

export function beginUpstreamLoad(state) {
  return {
    ...state,
    loading: true,
    error: null,
  };
}

export function completeUpstreamLoad(state, items) {
  return {
    ...state,
    items: [...items],
    loaded: true,
    loading: false,
    error: null,
  };
}

export function failUpstreamLoad(state, error) {
  return {
    ...state,
    loading: false,
    error,
  };
}

export function changeUpstreamQuery(state, query) {
  return {
    ...state,
    query,
  };
}

export function visibleUpstreamItems(state) {
  const query = state.query.trim().toLocaleLowerCase();
  if (!query) return state.items;
  return state.items.filter(({ title }) => (
    title.toLocaleLowerCase().includes(query)
  ));
}

export function moveUpstreamItem(
  state,
  { actionId, stage, position },
) {
  const moved = state.items.find(({ id }) => id === actionId);
  if (!moved || !UPSTREAM_STAGES.some(({ id }) => id === stage)) {
    return state;
  }

  const columns = new Map(UPSTREAM_STAGES.map(({ id }) => [id, []]));
  for (const item of state.items) {
    if (item.id === actionId) continue;
    columns.get(item.upstream_stage)?.push(item);
  }
  for (const items of columns.values()) {
    items.sort((left, right) => (
      left.upstream_rank - right.upstream_rank
    ));
  }

  const target = columns.get(stage);
  target.splice(Math.min(position, target.length), 0, {
    ...moved,
    upstream_stage: stage,
  });

  const items = UPSTREAM_STAGES.flatMap(({ id }) => (
    columns.get(id).map((item, upstreamRank) => ({
      ...item,
      upstream_stage: id,
      upstream_rank: upstreamRank,
    }))
  ));
  return {
    ...state,
    items,
  };
}
