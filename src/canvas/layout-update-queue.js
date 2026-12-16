import { createLayoutState } from './layout-state.js';

// One canvas revision, one outstanding write. Only the layout state owns
// changes; a failed write cannot clear edits made while it was in flight.
export function createLayoutUpdateQueue({
  layout = createLayoutState(),
  persist,
  onCommit,
  fetchSnapshot,
  applySnapshot,
  onInvalid,
  onBusyChange,
  onPause,
}) {
  let active = null;
  let generation = 0;
  let closed = false;
  let pause = null;

  function setPause(value) {
    pause = value;
    onPause?.(value);
  }

  async function drain(epoch, refresh) {
    let retried = refresh;
    while (epoch === generation && !closed) {
      if (refresh) {
        let snapshot;
        try {
          snapshot = await fetchSnapshot();
        } catch {
          if (epoch === generation) setPause({ type: 'retry' });
          return;
        }
        if (epoch !== generation) return;
        const { conflicts } = applySnapshot(snapshot);
        if (conflicts.length) {
          setPause({ type: 'conflict', conflicts });
          return;
        }
        refresh = false;
      }
      if (!layout.hasPending()) return;
      const batch = layout.beginBatch();
      let result;
      try {
        result = await persist(batch);
      } catch (error) {
        if (epoch !== generation) return;
        if (error.status === 400) {
          layout.finishBatch();
          onInvalid?.(batch, error);
          continue;
        }
        if (error.status === 409 && !retried && fetchSnapshot) {
          refresh = true;
          retried = true;
          continue;
        }
        setPause({ type: 'retry' });
        return;
      }
      if (epoch !== generation) return;
      onCommit?.(batch, result);
      layout.finishBatch();
      retried = false;
    }
  }

  function flush(refresh = false) {
    if (active || closed || pause || (!refresh && !layout.hasPending())) {
      return active ?? Promise.resolve();
    }
    const epoch = generation;
    active = drain(epoch, refresh).finally(() => {
      if (epoch !== generation) return;
      active = null;
      if (!pause && layout.hasPending()) flush();
      else onBusyChange?.(false);
    });
    onBusyChange?.(true);
    return active;
  }

  function enqueueMany(changes) {
    if (!closed) layout.stage(changes);
    return flush();
  }

  function clear() {
    generation++;
    active = null;
    layout.clear();
    setPause(null);
    onBusyChange?.(false);
  }

  return Object.freeze({
    enqueue: change => enqueueMany([change]),
    enqueueMany,
    isBusy: () => Boolean(active || pause),
    async whenIdle() {
      while (active) await active;
      return !pause && !closed;
    },
    resume({ useSaved = false } = {}) {
      if (!pause || active || closed) return;
      const { type, conflicts } = pause;
      if (useSaved && conflicts) layout.useSaved(conflicts);
      setPause(null);
      return flush(type === 'retry');
    },
    clear,
    close() {
      closed = true;
      clear();
    },
  });
}

