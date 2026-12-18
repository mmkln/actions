// Only the confirmed layout lives on canvas.items. The other layers are
// sparse patches, in API-client format, ordered by when the user made them.
export function layoutPatch(change) {
  const { x, y } = change;
  const patch = { x, y };
  if (change.positionAnchor) patch.position_anchor = change.positionAnchor;
  if ('width' in change) Object.assign(patch, { width: change.width, height: change.height });
  if ('contextItemId' in change) patch.context_item_id = change.contextItemId;
  return patch;
}

function merge(map, change) {
  map.set(change.itemId, { ...map.get(change.itemId), ...change });
}

// A resize also sends x/y. Do not treat those coordinates as a move if
// only the size was edited. Keep both axes (and both dimensions) together.
const FIELDS = [['x', 'y', 'position_anchor'], ['width', 'height'], ['context_item_id']];

function same(a, b, keys) {
  return keys.every(key => (a[key] ?? null) === (b[key] ?? null));
}

function diff(item, desired) {
  const change = { itemId: item.id, x: desired.x, y: desired.y };
  if (desired.position_anchor) change.positionAnchor = desired.position_anchor;
  if (!same(item, desired, FIELDS[1])) {
    Object.assign(change, { width: desired.width, height: desired.height });
  }
  if (!same(item, desired, FIELDS[2])) change.contextItemId = desired.context_item_id;
  return FIELDS.some(keys => !same(item, desired, keys)) ? change : null;
}

export function createLayoutState() {
  const preview = new Map();
  let pending = new Map();
  let sending = new Map();

  function resolve(item) {
    const sent = sending.get(item.id);
    const queued = pending.get(item.id);
    const drag = preview.get(item.id);
    if (!sent && !queued && !drag) return item;
    return {
      ...item,
      ...(sent && layoutPatch(sent)),
      ...(queued && layoutPatch(queued)),
      ...drag,
    };
  }

  function stage(changes) {
    for (const change of changes) {
      if (typeof change?.itemId !== 'string'
        || !Number.isFinite(change.x) || !Number.isFinite(change.y)) continue;
      merge(pending, change);
      preview.delete(change.itemId);
    }
  }

  function beginBatch() {
    sending = pending;
    pending = new Map();
    return [...sending.values()];
  }

  // Three-way merge after a conflict or an ambiguous network failure.
  // A lost response may mean the server already applied the sent batch.
  function reconcile(before, latest) {
    const base = new Map(before.map(item => [item.id, item]));
    const remote = new Map(latest.map(item => [item.id, item]));
    const next = new Map();
    const conflicts = [];
    let removed = false;
    for (const id of new Set([...sending.keys(), ...pending.keys()])) {
      const old = base.get(id);
      const saved = remote.get(id);
      if (!old || !saved) {
        removed = true;
        continue;
      }
      const sent = sending.has(id) ? { ...old, ...layoutPatch(sending.get(id)) } : old;
      const local = pending.has(id) ? { ...sent, ...layoutPatch(pending.get(id)) } : sent;
      const desired = { ...saved };
      for (const keys of FIELDS) {
        if (same(local, saved, keys)) continue;
        if (same(old, local, keys) && same(old, sent, keys)) continue;
        if (keys.includes('context_item_id') && local.context_item_id && !remote.has(local.context_item_id)) {
          removed = true;
          continue;
        }
        if (!same(old, saved, keys) && !same(sent, saved, keys)) {
          conflicts.push({ id, keys, local, saved });
        }
        for (const key of keys) desired[key] = local[key];
      }
      const change = diff(saved, desired);
      if (change) next.set(id, change);
    }
    sending.clear();
    pending = next;
    return { conflicts, removed };
  }

  function useSaved(conflicts) {
    for (const { id, keys, local, saved } of conflicts) {
      if (!pending.has(id)) continue;
      const desired = { ...saved, ...layoutPatch(pending.get(id)) };
      // Preserve newer edits made while the choice was visible.
      if (!same(desired, local, keys)) continue;
      for (const key of keys) desired[key] = saved[key];
      const change = diff(saved, desired);
      if (change) pending.set(id, change);
      else pending.delete(id);
    }
  }

  return {
    resolve,
    reconcile,
    useSaved,
    setPreview(positions) {
      for (const change of positions) preview.set(change.itemId, layoutPatch(change));
    },
    clearPreview: () => preview.clear(),
    stage,
    hasPending: () => pending.size > 0,
    beginBatch,
    finishBatch: () => sending.clear(),
    clear() {
      preview.clear();
      pending.clear();
      sending.clear();
    },
  };
}
