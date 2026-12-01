import { selectionRectangle } from './selection.js';

const DRAG_THRESHOLD_PX = 6;
const EDITABLE_SELECTOR = 'button, input, textarea, select, a, [contenteditable="true"]';

function closest(target, selector) {
  return target?.closest?.(selector) ?? null;
}

function distanceFromStart(gesture, event) {
  return Math.hypot(
    event.clientX - gesture.startClient.x,
    event.clientY - gesture.startClient.y,
  );
}

export function createCanvasInteractionController({
  viewport,
  eventTarget = globalThis.window,
  clientToWorld,
  hitTestVector,
  isBlocked = () => false,
  getCardDragDescriptor,
  getVectorDragDescriptor,
  getItemPosition,
  applyItemPositions,
  onItemDragStart = null,
  onItemDragMove = null,
  onItemDrop = null,
  onItemCancel = null,
  onItemFinish = null,
  onItemClick = null,
  onPanBy,
  onPanCommit,
  onMarqueeStart,
  onMarqueeMove,
  onMarqueeFinish,
  onSelectionToggle,
  onVectorHover = null,
  onWheelZoom,
}) {
  let gesture = null;
  let hoveredVectorId = null;

  function setVectorHover(vectorId) {
    if (vectorId === hoveredVectorId) return;
    hoveredVectorId = vectorId;
    onVectorHover?.(vectorId);
  }

  function beginItemGesture(event, descriptor) {
    if (!descriptor?.movingIds?.length) return false;
    const origins = new Map(
      descriptor.movingIds
        .map((itemId) => [itemId, getItemPosition(itemId)])
        .filter(([, position]) => position),
    );
    if (!origins.size) return false;

    gesture = {
      type: 'items',
      pointerId: event.pointerId,
      startClient: { x: event.clientX, y: event.clientY },
      startWorld: clientToWorld({ x: event.clientX, y: event.clientY }),
      descriptor,
      origins,
      dragging: false,
    };
    event.preventDefault();
    return true;
  }

  function beginPan(event) {
    gesture = {
      type: 'pan',
      pointerId: event.pointerId,
      lastClient: { x: event.clientX, y: event.clientY },
    };
    viewport.classList.add('is-panning');
    event.preventDefault();
  }

  function beginMarquee(event, cardId) {
    gesture = {
      type: 'marquee',
      pointerId: event.pointerId,
      phase: 'pending',
      cardId,
      startClient: { x: event.clientX, y: event.clientY },
      startWorld: clientToWorld({ x: event.clientX, y: event.clientY }),
      additive: event.shiftKey || event.ctrlKey || event.metaKey,
      context: null,
    };
    event.preventDefault();
  }

  function handlePointerDown(event) {
    if (gesture || isBlocked() || closest(event.target, EDITABLE_SELECTOR)) return;

    const cardElement = closest(event.target, '.canvas-card-position');
    const cardId = cardElement?.dataset.itemId ?? null;

    if (event.button === 2 && event.pointerType === 'mouse') {
      beginMarquee(event, cardId);
      return;
    }
    if (event.button !== 0) return;

    if (cardId) {
      beginItemGesture(event, getCardDragDescriptor(cardId, event));
      return;
    }

    const worldPoint = clientToWorld({ x: event.clientX, y: event.clientY });
    const vectorHit = hitTestVector(worldPoint);
    if (vectorHit) {
      beginItemGesture(event, getVectorDragDescriptor(vectorHit, event));
      return;
    }

    beginPan(event);
  }

  function moveItems(event) {
    if (!gesture.dragging) {
      if (distanceFromStart(gesture, event) < DRAG_THRESHOLD_PX) return;
      gesture.dragging = true;
      onItemDragStart?.(gesture.descriptor);
    }

    const pointer = clientToWorld({ x: event.clientX, y: event.clientY });
    const delta = {
      x: pointer.x - gesture.startWorld.x,
      y: pointer.y - gesture.startWorld.y,
    };
    const positions = [...gesture.origins].map(([itemId, origin]) => ({
      itemId,
      x: origin.x + delta.x,
      y: origin.y + delta.y,
    }));
    applyItemPositions(positions, gesture.descriptor);
    onItemDragMove?.(gesture.descriptor, positions);
  }

  function movePan(event) {
    const dx = event.clientX - gesture.lastClient.x;
    const dy = event.clientY - gesture.lastClient.y;
    gesture.lastClient = { x: event.clientX, y: event.clientY };
    onPanBy(dx, dy);
  }

  function moveMarquee(event) {
    if (gesture.phase === 'pending') {
      if (distanceFromStart(gesture, event) < DRAG_THRESHOLD_PX) return;
      if (gesture.cardId) {
        gesture = null;
        return;
      }
      gesture.phase = 'active';
      gesture.context = onMarqueeStart({
        additive: gesture.additive,
        startWorld: gesture.startWorld,
      });
    }

    const rectangle = selectionRectangle(
      gesture.startWorld,
      clientToWorld({ x: event.clientX, y: event.clientY }),
    );
    onMarqueeMove(rectangle, gesture.context);
  }

  function handlePointerMove(event) {
    if (gesture && event.pointerId === gesture.pointerId) {
      if (gesture.type === 'items') moveItems(event);
      else if (gesture.type === 'pan') movePan(event);
      else if (gesture.type === 'marquee') moveMarquee(event);
      return;
    }

    if (gesture || closest(event.target, '.canvas-card-position, button, input, textarea, select, a')) {
      setVectorHover(null);
      return;
    }
    const hit = hitTestVector(clientToWorld({
      x: event.clientX,
      y: event.clientY,
    }));
    setVectorHover(hit?.vectorItemId ?? null);
  }

  function finishItems(event, cancelled) {
    const current = gesture;
    if (cancelled) {
      const positions = [...current.origins].map(([itemId, origin]) => ({
        itemId,
        ...origin,
      }));
      applyItemPositions(positions, current.descriptor);
      onItemCancel?.(current.descriptor, positions);
    } else if (current.dragging) {
      const changes = current.descriptor.movingIds.map((itemId) => {
        const position = getItemPosition(itemId);
        return {
          itemId,
          x: Math.round(position.x),
          y: Math.round(position.y),
        };
      });
      applyItemPositions(changes, current.descriptor);
      onItemDrop?.(current.descriptor, changes);
    } else if (current.descriptor.clickItemId) {
      onItemClick?.(current.descriptor.clickItemId, event.timeStamp);
    }
    onItemFinish?.(current.descriptor, {
      cancelled,
      dragged: current.dragging,
    });
  }

  function finishPan() {
    viewport.classList.remove('is-panning');
    onPanCommit();
  }

  function finishMarquee(cancelled) {
    if (gesture.phase === 'active') {
      onMarqueeFinish(gesture.context, { cancelled });
    } else if (!cancelled && gesture.cardId) {
      onSelectionToggle(gesture.cardId);
    }
  }

  function finishPointer(event, cancelled = false) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    if (gesture.type === 'items') finishItems(event, cancelled);
    else if (gesture.type === 'pan') finishPan();
    else if (gesture.type === 'marquee') finishMarquee(cancelled);
    gesture = null;
  }

  function handlePointerUp(event) {
    finishPointer(event, false);
  }

  function handlePointerCancel(event) {
    finishPointer(event, true);
  }

  function handlePointerLeave() {
    if (!gesture) setVectorHover(null);
  }

  function handleWheel(event) {
    if (!event.ctrlKey) return;
    event.preventDefault();
    onWheelZoom(event.deltaY, { x: event.clientX, y: event.clientY });
  }

  function handleContextMenu(event) {
    if (closest(event.target, EDITABLE_SELECTOR)) return;
    event.preventDefault();
  }

  viewport.addEventListener('pointerdown', handlePointerDown);
  eventTarget.addEventListener('pointermove', handlePointerMove, true);
  eventTarget.addEventListener('pointerup', handlePointerUp, true);
  eventTarget.addEventListener('pointercancel', handlePointerCancel, true);
  viewport.addEventListener('pointerleave', handlePointerLeave);
  viewport.addEventListener('wheel', handleWheel, { passive: false });
  viewport.addEventListener('contextmenu', handleContextMenu);

  return Object.freeze({
    destroy() {
      viewport.removeEventListener('pointerdown', handlePointerDown);
      eventTarget.removeEventListener('pointermove', handlePointerMove, true);
      eventTarget.removeEventListener('pointerup', handlePointerUp, true);
      eventTarget.removeEventListener('pointercancel', handlePointerCancel, true);
      viewport.removeEventListener('pointerleave', handlePointerLeave);
      viewport.removeEventListener('wheel', handleWheel);
      viewport.removeEventListener('contextmenu', handleContextMenu);
    },
  });
}
