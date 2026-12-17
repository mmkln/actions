export const DRAG_THRESHOLD_PX = 6;

// PointerEvent.button and PointerEvent.buttons use different orderings.
const BUTTON_MASK = [1, 4, 2];

export function createDragSession(start, threshold = DRAG_THRESHOLD_PX) {
  const { clientX, clientY, button } = start;
  let latest = { dx: 0, dy: 0, dragging: threshold === 0 };

  return {
    get latest() { return latest; },

    sample(event) {
      const dx = event.clientX - clientX;
      const dy = event.clientY - clientY;
      if (dx !== latest.dx || dy !== latest.dy) {
        latest = { dx, dy, dragging: latest.dragging || Math.hypot(dx, dy) >= threshold };
      }
      return latest;
    },

    // Chorded mouse releases may arrive as pointermove. A later hover with
    // no buttons is not a release sample: retain the last real drag position.
    released(event) {
      return event.pointerType === 'mouse' && event.buttons != null
        && (event.buttons & BUTTON_MASK[button]) === 0;
    },
  };
}

export function translateItems(origins, { x, y }) {
  return [...origins].map(([itemId, origin]) => ({
    itemId, x: origin.x + x, y: origin.y + y,
    ...(origin.positionAnchor && { positionAnchor: origin.positionAnchor }),
  }));
}
