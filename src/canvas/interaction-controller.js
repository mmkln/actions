import {
  createCanvasSelection,
  selectionForItemClick,
  selectionForItemDrag,
  selectionRectangle,
} from './selection.js';
import { isNavigationArrow, keyboardPanDirection, normalizeWheelInput } from './navigation-input.js';
import { resolveMove, resolveResize, resizeChanged } from './card-transform.js';
import { RESIZE_STEP } from './grid.js';
import { createDragSession, DRAG_THRESHOLD_PX } from './drag-session.js';

const EDITABLE_SELECTOR = 'button, input, textarea, select, a, [contenteditable="true"]';
const NATIVE_SCROLL_SELECTOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-native-scroll]';
const WHEEL_COMMIT_DELAY_MS = 150;
const KEYBOARD_PAN_SPEED = 480;
const KEYBOARD_PAN_STEP = 24;

function closest(target, selector) {
  return target?.closest?.(selector) ?? null;
}

export function createCanvasInteractionController({
  viewport,
  eventTarget = globalThis.window,
  clientToWorld,
  hitTestContextHandle,
  isBlocked = () => false,
  canSelect = () => true,
  canHandleKeyboard = () => true,
  hasNavigationFocus = () => viewport.ownerDocument?.activeElement === viewport,
  getSelection,
  onSelectionChange,
  getSelectableIds,
  getCardDragDescriptor,
  getContextDragDescriptor,
  getItemPosition,
  isSnapEnabled = () => false,
  previewItemPositions,
  onItemDragStart = null,
  onItemDragMove = null,
  onItemDrop = null,
  onItemCancel = null,
  onItemFinish = null,
  onItemClick = null,
  onContextRequest = null,
  links = null,
  resize = null,
  onInteractionReset = null,
  getCamera,
  onPanBy,
  onPanPreview,
  onCameraCommit,
  onPanCancel = null,
  onMarqueeStart,
  onMarqueeMove,
  onMarqueeFinish,
  onContextHover = null,
  onWheelZoom,
  requestFrame = globalThis.requestAnimationFrame,
  cancelFrame = globalThis.cancelAnimationFrame,
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
  now = () => performance.now(),
  documentTarget = viewport.ownerDocument,
}) {
  let gesture = null;
  const idleWaiters = new Set();
  let hoveredContextId = null;
  let spacePressed = false;
  // Claim the right-button menu from pointerdown, including a delayed menu
  // after pointerup has already cleared the gesture.
  let suppressContextMenu = false;
  let wheelCommitTimer = null;
  let keyboardFrame = null;
  let keyboardLastTime = 0;
  let keyboardAccelerated = false;
  let cameraNavigationDirty = false;
  const pressedArrowKeys = new Set();

  function commitCameraNavigation() {
    if (!cameraNavigationDirty) return;
    cameraNavigationDirty = false;
    onCameraCommit();
  }

  function finishCameraNavigation() {
    if (wheelCommitTimer !== null) clearTimer(wheelCommitTimer);
    if (keyboardFrame !== null) cancelFrame(keyboardFrame);
    wheelCommitTimer = null;
    keyboardFrame = null;
    pressedArrowKeys.clear();
    keyboardAccelerated = false;
    commitCameraNavigation();
  }

  function scheduleCameraCommit() {
    if (wheelCommitTimer !== null) clearTimer(wheelCommitTimer);
    wheelCommitTimer = setTimer(() => {
      wheelCommitTimer = null;
      commitCameraNavigation();
    }, WHEEL_COMMIT_DELAY_MS);
  }

  function panWithKeyboard(distance) {
    const { x, y } = keyboardPanDirection(pressedArrowKeys);
    if (!x && !y) return;
    const speed = keyboardAccelerated ? 3 : 1;
    onPanBy(x * distance * speed, y * distance * speed);
    cameraNavigationDirty = true;
  }

  function tickKeyboardNavigation(timestamp) {
    keyboardFrame = null;
    if (isBlocked() || !canHandleKeyboard() || !hasNavigationFocus() || gesture) {
      finishCameraNavigation();
      return;
    }
    // Avoid a jump after a stalled frame; distance is independent of refresh rate.
    const elapsed = Math.max(0, Math.min(timestamp - keyboardLastTime, 50));
    keyboardLastTime = timestamp;
    panWithKeyboard(KEYBOARD_PAN_SPEED * elapsed / 1000);
    keyboardFrame = requestFrame(tickKeyboardNavigation);
  }

  function beginKeyboardNavigation(event) {
    if (!pressedArrowKeys.size) finishCameraNavigation();
    keyboardAccelerated = event.shiftKey;
    if (pressedArrowKeys.has(event.key)) return;
    pressedArrowKeys.add(event.key);
    // A quick tap must work even when released before the first animation frame.
    panWithKeyboard(KEYBOARD_PAN_STEP);
    if (keyboardFrame === null) {
      keyboardLastTime = now();
      keyboardFrame = requestFrame(tickKeyboardNavigation);
    }
  }

  function setContextHover(contextId) {
    if (contextId === hoveredContextId) return;
    hoveredContextId = contextId;
    if (contextId) viewport.classList.add('is-context-handle-hovered');
    else viewport.classList.remove('is-context-handle-hovered');
    onContextHover?.(contextId);
  }

  function setSpacePressed(pressed) {
    spacePressed = pressed;
    if (pressed) viewport.classList.add('is-pan-ready');
    else viewport.classList.remove('is-pan-ready');
  }

  function capturePointer(pointerId) {
    viewport.focus?.({ preventScroll: true });
    viewport.setPointerCapture?.(pointerId);
  }

  function startGesture(event, details, threshold = DRAG_THRESHOLD_PX) {
    gesture = {
      pointerId: event.pointerId,
      button: event.button,
      startClient: { x: event.clientX, y: event.clientY },
      startWorld: clientToWorld({ x: event.clientX, y: event.clientY }),
      additive: Boolean(event.shiftKey),
      modified: Boolean(event.shiftKey || event.ctrlKey || event.metaKey || event.altKey),
      ...details,
    };
    if (details.type === 'items' || details.type === 'pan') {
      gesture.camera = getCamera();
      gesture.drag = createDragSession(event, threshold);
    }
    // Capture before the first move, including a fast right drag outside.
    capturePointer(event.pointerId);
    if (event.button !== 2) event.preventDefault();
  }

  function beginPan(event, { clearOnTap = false } = {}) {
    onInteractionReset?.();
    // Only gestures with a click/tap alternative need to wait for movement.
    const threshold = event.button === 2 || clearOnTap ? DRAG_THRESHOLD_PX : 0;
    startGesture(event, {
      type: 'pan',
      clearOnTap,
      cardId: closest(event.target, '.canvas-card-position')?.dataset.itemId ?? null,
    }, threshold);
    if (event.button === 2) suppressContextMenu = true;
    if (gesture.drag.latest.dragging) viewport.classList.add('is-panning');
  }

  function handlePointerStart(event) {
    finishCameraNavigation();
    // A new mouse press can be the first event after a missed release.
    if (gesture?.drag && event.pointerType === 'mouse' && event.pointerId === gesture.pointerId
      && (event.button === gesture.button || gesture.drag.released(event))) finishLastSample();
    // A new click, even outside the viewport, must not inherit suppression.
    if (!gesture) suppressContextMenu = false;
  }

  function handlePointerDown(event) {
    if (gesture || isBlocked()) return;
    const handle = links && closest(event.target, '[data-connection-handle]');
    const grip = resize && closest(event.target, '[data-resize-handle]');
    if (!handle && !grip && closest(event.target, EDITABLE_SELECTOR)) return;
    finishCameraNavigation();
    if (event.button === 1 || event.button === 2 || (event.button === 0 && spacePressed)) {
      beginPan(event);
      return;
    }
    if (event.button !== 0) return;

    const cardId = closest(event.target, '.canvas-card-position')?.dataset.itemId;
    if (grip) {
      if (!canSelect() || links?.active()) return;
      const origin = resize.describe(cardId);
      if (origin) startGesture(event, { type: 'resize', cardId, origin, dragging: false });
      return;
    }
    if (links?.active()) {
      startGesture(event, { type: 'link-target', cardId, dragging: false });
      return;
    }
    if (handle) {
      if (links.start(cardId, handle.dataset.connectionHandle)) {
        onInteractionReset?.();
        startGesture(event, { type: 'link', cardId, dragging: false });
      }
      return;
    }
    if (cardId) {
      if (!canSelect()) return;
      startGesture(event, {
        type: 'items', cardId,
        previousSelection: createCanvasSelection(getSelection().selectedIds),
      });
      return;
    }

    const hit = hitTestContextHandle(clientToWorld({ x: event.clientX, y: event.clientY }));
    if (hit && canSelect()) {
      startGesture(event, { type: 'items', contextHit: hit });
      return;
    }

    const selectable = canSelect();
    if (event.pointerType === 'touch' || !selectable) {
      beginPan(event, { clearOnTap: selectable && !event.shiftKey });
      return;
    }
    startGesture(event, { type: 'marquee', phase: 'pending', context: null });
  }

  function passedThreshold(event, current = gesture) {
    return Math.hypot(
      event.clientX - current.startClient.x,
      event.clientY - current.startClient.y,
    ) >= DRAG_THRESHOLD_PX;
  }

  function resizeAt(current, event) {
    current.lastPointer = { clientX: event.clientX, clientY: event.clientY };
    const point = clientToWorld({ x: event.clientX, y: event.clientY });
    current.snap = shouldSnap(event);
    return resolveResize(current.origin, {
      x: point.x - current.startWorld.x,
      y: point.y - current.startWorld.y,
    }, { snap: current.snap });
  }

  function previewResize(current, event) {
    const change = resizeAt(current, event);
    resize.preview(current.cardId, change, current.snap);
  }

  function finishResize(current, event, cancelled) {
    if (cancelled) {
      resize.cancel(current.cardId);
    } else if (current.dragging || passedThreshold(event, current)) {
      const change = resizeAt(current, event);
      onInteractionReset?.();
      if (!resizeChanged(current.origin, change)) {
        resize.cancel(current.cardId);
      } else {
        resize.commit(current.cardId, change);
      }
    } else {
      // Capture retargets pointerup to the viewport, so a native dblclick on
      // the button isn't reliable. Track clicks independently of card editing.
      resize.click(current.cardId, event.timeStamp);
    }
  }

  function beginItemDrag(current) {
    onInteractionReset?.();
    if (current.cardId) {
      onSelectionChange(selectionForItemDrag(getSelection(), current.cardId, current));
    }
    const descriptor = current.cardId
      ? getCardDragDescriptor(current.cardId)
      : getContextDragDescriptor(current.contextHit, { shiftKey: current.additive });
    const origins = new Map((descriptor?.movingIds ?? [])
      .map(id => [id, getItemPosition(id, descriptor)])
      .filter(([, position]) => position));
    if (!origins.size) return false;
    current.descriptor = descriptor;
    current.origins = origins;
    onItemDragStart?.(descriptor);
    return true;
  }

  function shouldSnap(event) {
    return isSnapEnabled() && !event.ctrlKey && !event.metaKey;
  }

  function updateDrag(current, event) {
    const previous = current.drag.latest;
    const sample = current.drag.sample(event);
    const snap = current.type === 'items' && shouldSnap(event);
    if (!sample.dragging || (sample === previous && current.snap === snap)) return true;
    current.snap = snap;
    if (current.type === 'pan') {
      viewport.classList.add('is-panning');
      const { x, y, scale } = current.camera;
      onPanPreview({ x: x + sample.dx, y: y + sample.dy, scale });
    } else {
      if (!current.origins && !beginItemDrag(current)) return false;
      current.lastPointer = { clientX: event.clientX, clientY: event.clientY };
      current.positions = resolveMove(current.origins, current.descriptor, sample, current.camera.scale, snap);
      previewItemPositions(current.positions, snap ? current.cardId : null);
      onItemDragMove?.(current.descriptor, current.positions);
    }
    return true;
  }

  function moveMarquee(event) {
    if (gesture.phase === 'pending') {
      if (!passedThreshold(event)) return;
      onInteractionReset?.();
      gesture.phase = 'active';
      gesture.context = onMarqueeStart({ additive: gesture.additive, startWorld: gesture.startWorld });
    }
    onMarqueeMove(selectionRectangle(
      gesture.startWorld,
      clientToWorld({ x: event.clientX, y: event.clientY }),
    ), gesture.context);
  }

  // Pointer capture retargets events to the viewport, not the card under the cursor.
  function linkHit(event) {
    const clientPoint = { x: event.clientX, y: event.clientY };
    const element = documentTarget.elementFromPoint(clientPoint.x, clientPoint.y);
    const inside = viewport.contains(element);
    const targetId = inside ? closest(element, '.canvas-card-position')?.dataset.itemId : null;
    return { clientPoint, worldPoint: clientToWorld(clientPoint), targetId, inside };
  }

  function finishLink(current, event, cancelled) {
    if (cancelled) {
      if (current.type === 'link') links.close();
      else links.preview(null);
      return;
    }
    const dragged = current.dragging || passedThreshold(event, current);
    if (current.type === 'link-target') {
      if (dragged) return;
      const hit = linkHit(event);
      if (hit.inside && current.cardId === hit.targetId) {
        if (hit.targetId) links.toggle(hit.targetId);
        else links.close();
      }
      return;
    }
    if (!dragged) {
      links.pin();
      return;
    }
    const hit = linkHit(event);
    if (hit.targetId) links.add(hit.targetId);
    if (event.shiftKey && hit.inside) links.pin();
    else {
      links.close();
      if (hit.inside && !hit.targetId) onContextRequest?.({ ...hit, cardId: current.cardId });
    }
  }

  function handlePointerMove(event) {
    if (gesture) {
      if (event.pointerId !== gesture.pointerId) return;
      if (gesture.drag) {
        if (gesture.drag.released(event)) {
          if (event.button === gesture.button) finishGesture(event, false);
          else finishLastSample();
        } else {
          event.preventDefault();
          if (!updateDrag(gesture, event)) cancelActiveGesture();
        }
        return;
      }
      if (isBlocked()) { cancelActiveGesture(); return; }
      if (gesture.type === 'resize') {
        gesture.dragging ||= passedThreshold(event);
        if (gesture.dragging) previewResize(gesture, event);
      } else if (gesture.type === 'link' || gesture.type === 'link-target') {
        gesture.dragging ||= passedThreshold(event);
        if (gesture.dragging) links.preview(gesture.type === 'link' ? linkHit(event) : null);
      } else if (gesture.type === 'marquee') moveMarquee(event);
      return;
    }
    if (links?.active()) {
      links.preview(!isBlocked() && viewport.contains(event.target) ? linkHit(event) : null);
      return;
    }
    if (isBlocked() || closest(event.target, '.canvas-card-position, ' + EDITABLE_SELECTOR)) {
      setContextHover(null);
      return;
    }
    const hit = hitTestContextHandle(clientToWorld({ x: event.clientX, y: event.clientY }));
    setContextHover(hit?.contextItemId ?? null);
  }

  function finishItems(current, event, cancelled) {
    if (cancelled) {
      if (current.origins) onItemCancel?.(current.descriptor, current.origins);
      if (current.previousSelection) onSelectionChange(current.previousSelection);
    } else if (current.positions) {
      onItemDrop?.(current.descriptor, current.positions);
    } else {
      if (current.cardId) {
        onSelectionChange(selectionForItemClick(getSelection(), current.cardId, current));
      }
      if (current.modified) onInteractionReset?.();
      else onItemClick?.(current.cardId ?? current.contextHit.contextItemId, event.timeStamp);
    }
    if (current.descriptor) {
      onItemFinish?.(current.descriptor, { cancelled, dragged: current.drag.latest.dragging });
    }
  }

  function clearSelection() {
    if (!canSelect() || !getSelection().selectedIds.size) return false;
    onSelectionChange(createCanvasSelection());
    return true;
  }

  function finishGesture(event, cancelled) {
    if (!gesture) return false;
    const current = gesture;
    // Clear first: releasePointerCapture/lostpointercapture must not finish twice.
    gesture = null;
    if (viewport.hasPointerCapture?.(current.pointerId)) {
      viewport.releasePointerCapture(current.pointerId);
    }
    // The release may be the first event beyond the threshold.
    if (!cancelled && current.drag && event) cancelled = !updateDrag(current, event);
    if (cancelled) onInteractionReset?.();
    if (current.type === 'resize') finishResize(current, event, cancelled);
    else if (current.type === 'link' || current.type === 'link-target') finishLink(current, event, cancelled);
    else if (current.type === 'items') finishItems(current, event, cancelled);
    else if (current.type === 'pan') {
      viewport.classList.remove('is-panning');
      if (current.drag.latest.dragging) {
        if (cancelled) onPanCancel?.(current.camera);
        else onCameraCommit();
      } else if (!cancelled && current.clearOnTap) {
        clearSelection();
      } else if (!cancelled && event && current.button === 2 && onContextRequest
        && viewport.contains(event.target)) {
        onContextRequest({
          clientPoint: current.startClient,
          worldPoint: current.startWorld,
          cardId: current.cardId,
        });
      }
    } else if (current.phase === 'active') {
      onMarqueeFinish(current.context, { cancelled });
    } else if (!cancelled) {
      onInteractionReset?.();
      if (!current.additive) clearSelection();
    }
    for (const resolve of idleWaiters) resolve();
    idleWaiters.clear();
    return true;
  }

  function cancelActiveGesture() {
    return finishGesture(null, true);
  }

  function handlePointerUp(event) {
    if (gesture?.pointerId !== event.pointerId) return;
    if (gesture.button === event.button) finishGesture(event, isBlocked());
    else if (gesture.drag?.released(event)) finishLastSample();
  }

  function finishLastSample() {
    // A missed release must never turn into a click or open a menu.
    finishGesture(null, !gesture.drag.latest.dragging);
  }

  function interruptGesture() {
    if (gesture?.type === 'pan') finishLastSample();
    else cancelActiveGesture();
  }

  function handlePointerCancel(event) {
    if (gesture?.pointerId === event.pointerId) interruptGesture();
  }

  function handleLostCapture(event) {
    // Moving cards and the camera can continue using the window listeners.
    if (!gesture?.drag) handlePointerCancel(event);
  }

  function handlePointerLeave() {
    if (!gesture) {
      setContextHover(null);
      links?.preview(null);
    }
  }

  function refreshSnap(event) {
    if (!gesture?.lastPointer || !['Control', 'Meta'].includes(event.key)) return;
    const pointer = { ...gesture.lastPointer, ctrlKey: event.ctrlKey, metaKey: event.metaKey };
    if (gesture.type === 'items') updateDrag(gesture, pointer);
    if (gesture.type === 'resize') previewResize(gesture, pointer);
  }

  function handleKeyDown(event) {
    refreshSnap(event);
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      suppressContextMenu = false;
    }
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
      if (pressedArrowKeys.size) finishCameraNavigation();
    }
    if (event.defaultPrevented || event.isComposing || isBlocked() || !canHandleKeyboard(event)) return false;
    const grip = resize && closest(event.target, '[data-resize-handle]');
    if (grip && !gesture && canSelect() && event.key !== 'Escape') {
      if (event.ctrlKey || event.metaKey || event.altKey) return false;
      const id = closest(event.target, '.canvas-card-position')?.dataset.itemId;
      const origin = resize.describe(id);
      if (!origin) return false;
      if (isNavigationArrow(event.key)) {
        const snap = isSnapEnabled();
        const step = (snap ? RESIZE_STEP : 8) * (event.shiftKey ? 4 : 1);
        const delta = {
          x: event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
          y: event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0,
        };
        const change = resolveResize(origin, delta, { snap, keyboard: true });
        if (resizeChanged(origin, change)) resize.commit(id, change);
      } else if (event.key === 'Enter' || event.code === 'Space') {
        if (!event.repeat) resize.reset(id);
      } else return false;
      event.preventDefault();
      return true;
    }
    const escapeFromCard = event.key === 'Escape' && closest(event.target, '.canvas-card-position :is(button, a)');
    if (!escapeFromCard && closest(event.target, EDITABLE_SELECTOR)) return false;
    if (pressedArrowKeys.size) keyboardAccelerated = event.shiftKey;
    if (isNavigationArrow(event.key)) {
      if (gesture || !hasNavigationFocus() || event.ctrlKey || event.metaKey || event.altKey) return false;
      event.preventDefault();
      beginKeyboardNavigation(event);
      return true;
    }
    let handled = false;
    if (event.code === 'Space' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      finishCameraNavigation();
      setSpacePressed(true);
      handled = true;
    } else if (event.key === 'Escape') {
      const wasNavigating = pressedArrowKeys.size > 0;
      finishCameraNavigation();
      handled = cancelActiveGesture() || wasNavigating;
      if (!handled && clearSelection()) {
        onInteractionReset?.();
        if (escapeFromCard) viewport.focus?.({ preventScroll: true });
        handled = true;
      }
    } else if (
      !gesture && canSelect() && event.code === 'KeyA'
      && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
    ) {
      onInteractionReset?.();
      onSelectionChange(createCanvasSelection(getSelectableIds()));
      handled = true;
    }
    if (handled) event.preventDefault();
    return handled;
  }

  function handleKeyUp(event) {
    refreshSnap(event);
    if (event.code === 'Space') setSpacePressed(false);
    keyboardAccelerated = Boolean(event.shiftKey);
    if (pressedArrowKeys.delete(event.key) && !pressedArrowKeys.size) {
      finishCameraNavigation();
    }
  }

  function reset({ keepPan = false } = {}) {
    finishCameraNavigation();
    setSpacePressed(false);
    if (keepPan) interruptGesture();
    else cancelActiveGesture();
    links?.preview(null);
    setContextHover(null);
  }

  function handleWheel(event) {
    if (event.defaultPrevented || isBlocked() || closest(event.target, NATIVE_SCROLL_SELECTOR)) return;
    // Pixel-mode trackpads need no DOM measurement for input normalization.
    const bounds = event.deltaMode === 2 ? viewport.getBoundingClientRect() : {};
    const lineHeight = event.deltaMode === 1
      ? Number.parseFloat(viewport.ownerDocument?.defaultView?.getComputedStyle(viewport).lineHeight) || 16
      : 16;
    const command = normalizeWheelInput(event, { width: bounds.width, height: bounds.height, lineHeight });
    if (!command) return;
    if (event.cancelable) event.preventDefault();
    if (gesture) return;
    if (pressedArrowKeys.size) finishCameraNavigation();
    if (command.type === 'pan') onPanBy(command.dx, command.dy);
    else onWheelZoom(command.delta, command.point);
    cameraNavigationDirty = true;
    scheduleCameraCommit();
  }

  function handleBlur() {
    reset({ keepPan: true });
  }

  function handleVisibilityChange() {
    if (documentTarget.hidden) handleBlur();
  }

  function handleContextMenu(event) {
    if (event.button !== 2) return;
    if (!viewport.contains(event.target)) return;
    const rightPan = gesture?.type === 'pan' && gesture.button === 2;
    if (!rightPan && !suppressContextMenu) return;

    // macOS may open the menu before any pointermove. Suppress it without
    // cancelling the pending pan; Windows may send it only after pointerup.
    event.preventDefault();
    suppressContextMenu = false;
  }

  eventTarget.addEventListener('pointerdown', handlePointerStart, true);
  viewport.addEventListener('pointerdown', handlePointerDown);
  eventTarget.addEventListener('pointermove', handlePointerMove, true);
  eventTarget.addEventListener('pointerup', handlePointerUp, true);
  eventTarget.addEventListener('pointercancel', handlePointerCancel, true);
  eventTarget.addEventListener('blur', handleBlur);
  eventTarget.addEventListener('pagehide', handleBlur);
  viewport.addEventListener('blur', finishCameraNavigation);
  documentTarget?.addEventListener('visibilitychange', handleVisibilityChange);
  viewport.addEventListener('lostpointercapture', handleLostCapture);
  viewport.addEventListener('pointerleave', handlePointerLeave);
  viewport.addEventListener('wheel', handleWheel, { passive: false });
  eventTarget.addEventListener('contextmenu', handleContextMenu, true);

  return Object.freeze({
    whenGestureEnds() {
      return gesture ? new Promise(resolve => idleWaiters.add(resolve)) : Promise.resolve();
    },
    hasActiveInput: () => (
      gesture !== null || spacePressed || pressedArrowKeys.size > 0
      || keyboardFrame !== null || wheelCommitTimer !== null
    ),
    handleKeyDown, handleKeyUp, cancelActiveGesture, reset,
    destroy() {
      reset();
      eventTarget.removeEventListener('pointerdown', handlePointerStart, true);
      viewport.removeEventListener('pointerdown', handlePointerDown);
      eventTarget.removeEventListener('pointermove', handlePointerMove, true);
      eventTarget.removeEventListener('pointerup', handlePointerUp, true);
      eventTarget.removeEventListener('pointercancel', handlePointerCancel, true);
      eventTarget.removeEventListener('blur', handleBlur);
      eventTarget.removeEventListener('pagehide', handleBlur);
      viewport.removeEventListener('blur', finishCameraNavigation);
      documentTarget?.removeEventListener('visibilitychange', handleVisibilityChange);
      viewport.removeEventListener('lostpointercapture', handleLostCapture);
      viewport.removeEventListener('pointerleave', handlePointerLeave);
      viewport.removeEventListener('wheel', handleWheel);
      eventTarget.removeEventListener('contextmenu', handleContextMenu, true);
    },
  });
}
