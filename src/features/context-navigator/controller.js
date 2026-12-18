import { createContextNavigatorView } from './view.js';
import { loadSlots, preferenceKey, saveSlots } from './preferences.js';
import {
  menuPosition, MOVEMENT_THRESHOLD, normalizeSlots, searchContexts, slotAtPoint,
  contextTargetBounds,
} from './model.js';

const EDITABLE = 'input, textarea, select, button, a, [contenteditable]:not([contenteditable="false"])';

export function createContextNavigator({
  mountPoint, viewport, storage, readBoardState, canOpen, getContextGeometry, camera,
  onOpen = () => {}, createView = createContextNavigatorView,
}) {
  const document = mountPoint.ownerDocument;
  const window = document.defaultView;
  const listeners = new window.AbortController();
  const options = { signal: listeners.signal };
  let active = false;
  let disabled = true;
  let destroyed = false;
  let boardState = { accountId: null, canvasId: null, contexts: [] };
  let scope = null;
  let initialized = false;
  let slots = Array(6).fill(null);
  let history = [];
  let lastVisited = null;
  let previousFocus = null;
  let pointer = null;
  let pointerOnCanvas = false;
  let state = closedState();

  function closedState() {
    return {
      mode: 'closed', query: '', searching: false, selectedId: null,
      resultId: null, origin: null, center: null, compact: false, armed: false,
      assignSlot: null, replaceId: null, error: '',
    };
  }

  const view = createView(mountPoint, {
    onOpen: () => open('open'), onClose: () => close(), onShortcut: shortcut,
    onSearch: startSearch, onQuery: setQuery, onBack: goBack,
    onSelect: choose, onPin: togglePin, onSlot: chooseSlot,
    onReplace: replaceSlot, onCancelAssignment: cancelAssignment,
  });

  function isOpen() { return state.mode !== 'closed'; }
  function size() { return { width: window.innerWidth, height: window.innerHeight }; }
  function results() { return searchContexts(boardState.contexts, state.query); }
  function persistSlots() { saveSlots(storage, boardState, slots); }

  function syncBoardState() {
    const next = readBoardState();
    const nextScope = preferenceKey(next);
    if (scope !== nextScope) {
      close({ restoreFocus: false });
      scope = nextScope;
      history = [];
      lastVisited = null;
      const saved = loadSlots(storage, next);
      initialized = saved !== null;
      slots = saved ?? Array(6).fill(null);
    }
    boardState = { ...next, contexts: next.contexts ?? [] };
    if (!initialized && scope && boardState.contexts.length) {
      slots = normalizeSlots(searchContexts(boardState.contexts, '').slice(0, 6).map(({ id }) => id), boardState.contexts);
      initialized = true;
      persistSlots();
    } else {
      const normalized = normalizeSlots(slots, boardState.contexts);
      if (JSON.stringify(normalized) !== JSON.stringify(slots)) {
        slots = normalized;
        if (scope) persistSlots();
      }
    }
    if (!boardState.contexts.some(({ id }) => id === lastVisited)) lastVisited = null;
    if (!boardState.contexts.some(({ id }) => id === state.selectedId)) state.selectedId = null;
  }

  function render() {
    if (destroyed) return;
    const found = results();
    if (!found.some(({ id }) => id === state.resultId)) state.resultId = found[0]?.id ?? null;
    view.render({
      ...state, active, disabled, contexts: boardState.contexts, slots, results: found,
      canGoBack: history.length > 0, lastVisited,
      lastVisitedTitle: boardState.contexts.find(({ id }) => id === lastVisited)?.title ?? null,
    });
  }

  function refresh() {
    if (destroyed) return;
    syncBoardState();
    render();
  }

  function open(mode) {
    if (destroyed || !active || disabled || isOpen() || !canOpen()) return false;
    syncBoardState();
    if (!scope) return false;
    previousFocus = document.activeElement;
    const bounds = viewport.getBoundingClientRect();
    const origin = mode === 'hold' && pointerOnCanvas && pointer
      ? { ...pointer } : { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
    const layout = menuPosition(origin, size());
    state = {
      ...closedState(), ...layout, origin,
      mode: layout.compact ? 'open' : mode,
      searching: layout.compact,
    };
    onOpen();
    render();
    view.open({ search: state.searching });
    return true;
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen()) return;
    state = closedState();
    view.close();
    render();
    if (restoreFocus) {
      const target = previousFocus?.isConnected ? previousFocus : viewport;
      target?.focus({ preventScroll: true });
    }
    previousFocus = null;
  }

  function startSearch() {
    if (!isOpen()) return;
    state.mode = 'open';
    state.searching = true;
    state.selectedId = null;
    render();
  }

  function setQuery(query) {
    startSearch();
    state.query = query;
    state.resultId = null;
    state.error = '';
    render();
  }

  function navigate(id) {
    syncBoardState();
    if (!isOpen()) return false;
    return jump(id);
  }

  function shortcut(id) {
    if (!active || disabled || destroyed || isOpen() || !canOpen()) return;
    syncBoardState();
    if (id === null) {
      camera.fitAll();
      lastVisited = null;
      render();
      viewport.focus({ preventScroll: true });
    } else if (slots.includes(id)) {
      jump(id);
    }
  }

  function jump(id) {
    const exists = boardState.contexts.some((context) => context.id === id);
    const bounds = exists ? contextTargetBounds(getContextGeometry(id), viewport.getBoundingClientRect()) : null;
    if (!bounds) {
      if (!isOpen()) open('open');
      state.error = exists ? 'This context is not ready yet. Try again.' : 'This context is no longer on the canvas.';
      render();
      return false;
    }
    const previousCamera = camera.read();
    camera.fitBounds(bounds);
    history.push({ ...previousCamera });
    history = history.slice(-20);
    lastVisited = id;
    if (isOpen()) close({ restoreFocus: false });
    else render();
    viewport.focus({ preventScroll: true });
    return true;
  }

  function choose(id) {
    if (state.assignSlot !== null) {
      assign(state.assignSlot, id);
      return;
    }
    navigate(id);
  }

  function goBack() {
    syncBoardState();
    if (!isOpen() || !history.length) return;
    camera.restore(history.pop());
    lastVisited = null;
    close({ restoreFocus: false });
    viewport.focus({ preventScroll: true });
  }

  function assign(index, id) {
    syncBoardState();
    if (!isOpen() || !boardState.contexts.some((context) => context.id === id)) return;
    slots = slots.map((slot) => slot === id ? null : slot);
    slots[index] = id;
    persistSlots();
    state.assignSlot = null;
    state.replaceId = null;
    render();
    view.focusSearch();
  }

  function togglePin(id) {
    syncBoardState();
    if (!isOpen() || !boardState.contexts.some((context) => context.id === id)) return;
    const existing = slots.indexOf(id);
    if (existing >= 0) {
      slots[existing] = null;
      persistSlots();
      render();
      view.focusSearch();
    } else {
      const empty = slots.indexOf(null);
      if (empty >= 0) assign(empty, id);
      else { state.replaceId = id; render(); view.focusReplacement(); }
    }
  }

  function chooseSlot(index) {
    if (slots[index]) choose(slots[index]);
    else {
      state.assignSlot = index;
      state.query = '';
      startSearch();
      view.focusSearch();
    }
  }
  function replaceSlot(index) { if (state.replaceId) assign(index, state.replaceId); }
  function cancelAssignment() {
    state.assignSlot = null;
    state.replaceId = null;
    render();
    view.focusSearch();
  }

  function handleKeyDown(event) {
    if (destroyed || event.defaultPrevented || event.isComposing) return false;
    if (!isOpen()) {
      if (event.code !== 'KeyC' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
      if (event.target?.closest?.(EDITABLE) && !view.isLauncherFocused()) return false;
      if (!pointerOnCanvas && document.activeElement !== viewport && !view.isLauncherFocused()) return false;
      if (!open('hold')) return false;
    } else if (event.key === 'Escape') {
      close();
    } else if (event.key === 'Tab') {
      state.mode = 'open'; // Releasing C after keyboard interaction cannot jump.
      return false;
    } else if (event.code === 'KeyC' && state.mode === 'hold') {
      // Consume auto-repeat without reopening or changing the origin.
    } else if (event.ctrlKey || event.metaKey || event.altKey) {
      return false;
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && view.isSearchFocused() && !state.replaceId) {
      const found = results();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const index = found.findIndex(({ id }) => id === state.resultId);
      state.resultId = found.length ? found[(index + direction + found.length) % found.length].id : null;
      render();
      view.revealResult(state.resultId);
    } else if (event.key === 'Enter' && view.isSearchFocused() && !state.replaceId) {
      if (state.resultId) choose(state.resultId);
    } else return false;
    event.preventDefault();
    return true;
  }

  function handleKeyUp(event) {
    if (event.code !== 'KeyC' || state.mode !== 'hold') return false;
    const id = state.armed ? state.selectedId : null;
    if (id) navigate(id);
    else close();
    event.preventDefault();
    return true;
  }

  function handlePointerMove(event) {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    pointerOnCanvas = viewport.contains(event.target);
    if (!isOpen() || state.searching) return;
    if (Math.hypot(pointer.x - state.origin.x, pointer.y - state.origin.y) >= MOVEMENT_THRESHOLD) state.armed = true;
    const index = slotAtPoint(pointer, state.center);
    const selected = index === null ? null : slots[index];
    if (state.selectedId !== selected) { state.selectedId = selected; render(); }
  }

  function cancelWithoutFocus() { close({ restoreFocus: false }); pointerOnCanvas = false; }
  window.addEventListener('pointermove', handlePointerMove, { ...options, capture: true });
  window.addEventListener('blur', cancelWithoutFocus, options);
  window.addEventListener('pagehide', cancelWithoutFocus, options);
  window.addEventListener('resize', () => close({ restoreFocus: false }), options);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelWithoutFocus();
  }, options);

  render();
  return Object.freeze({
    open: () => open('open'), close, isOpen, handleKeyDown, handleKeyUp, refresh,
    activate() { active = true; refresh(); },
    deactivate() { active = false; close({ restoreFocus: false }); render(); },
    setDisabled(value) {
      disabled = Boolean(value);
      if (disabled) close({ restoreFocus: false });
      render();
    },
    reset() {
      close({ restoreFocus: false });
      scope = null; initialized = false; slots = Array(6).fill(null);
      history = []; lastVisited = null; boardState = { accountId: null, canvasId: null, contexts: [] };
      render();
    },
    destroy() {
      if (destroyed) return;
      close({ restoreFocus: false });
      destroyed = true;
      listeners.abort();
      history = [];
      view.destroy();
    },
  });
}
