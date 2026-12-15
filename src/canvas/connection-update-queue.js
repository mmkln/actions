function normalizeUpdate(update) {
  const { sourceItemId, targetItemId, connected } = update ?? {};
  if (typeof sourceItemId !== 'string' || typeof targetItemId !== 'string'
    || sourceItemId === targetItemId || typeof connected !== 'boolean') return null;
  return { sourceItemId, targetItemId, connected, ...(update.afterPlacement && { afterPlacement: true }) };
}

/**
 * Serializes revision-based connection writes across the complete canvas.
 * Repeated edits of one pair collapse to its latest requested state.
 */
export function createConnectionUpdateQueue({
  persist,
  onCommit,
  onBusyChange = null,
  onError = null,
}) {
  const pendingByPair = new Map();
  let activePromise = null;
  let closed = false;

  async function drain() {
    onBusyChange?.(true);
    try {
      while (!closed && pendingByPair.size > 0) {
        const [key, update] = pendingByPair.entries().next().value;
        pendingByPair.delete(key);

        try {
          const result = await persist(update);
          await onCommit?.(result, update);
        } catch (error) {
          pendingByPair.clear();
          await onError?.(error, update);
          break;
        }
      }
    } finally {
      activePromise = null;
      onBusyChange?.(false);
      if (!closed && pendingByPair.size > 0) start();
    }
  }

  function start() {
    if (!activePromise && !closed) activePromise = drain();
    return activePromise;
  }

  return Object.freeze({
    enqueue(update) {
      if (closed) return Promise.resolve();
      const normalized = normalizeUpdate(update);
      if (!normalized) return Promise.resolve();

      pendingByPair.set(`${normalized.sourceItemId}:${normalized.targetItemId}`, normalized);
      return start();
    },

    isBusy() {
      return activePromise !== null;
    },

    async whenIdle() {
      while (activePromise) await activePromise;
    },

    clear() {
      pendingByPair.clear();
    },

    close() {
      closed = true;
      pendingByPair.clear();
    },
  });
}
