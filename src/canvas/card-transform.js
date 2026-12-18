import { centerOf, moveDelta, rectFromCenter } from './board-geometry.js';
import { clampCardSize } from './card-resize.js';
import { translateItems } from './drag-session.js';
import { snapPoint } from './grid.js';

// Keep origins immutable: Ctrl/Command can change while the pointer is still.
export function resolveMove(origins, descriptor, sample, scale, snap) {
  const { primaryItemId, contextItemId, isEmpty } = descriptor;
  const id = isEmpty ? contextItemId : primaryItemId;
  const primary = origins.get(id);
  const delta = moveDelta(sample, scale, primary?.center ?? primary, snap);
  if (snap && primary?.center && origins.size === 1) {
    return [{
      itemId: id, positionAnchor: 'center',
      x: primary.center.x + delta.x, y: primary.center.y + delta.y,
    }];
  }
  // Preserve all offsets and anchor types in a group or context island.
  return translateItems(origins, delta);
}

export function resolveResize(origin, delta, { snap, keyboard = false }) {
  const { itemId, rect, anchor, symmetric } = origin;
  const factor = symmetric && !keyboard ? 2 : 1;
  const size = clampCardSize({
    width: rect.width + delta.x * factor,
    height: rect.height + delta.y * factor,
  }, rect.appearance, snap);
  const center = centerOf(rect);
  if (snap || anchor === 'center') {
    return { itemId, positionAnchor: 'center', ...(snap ? snapPoint(center) : center), ...size };
  }
  // A temporary bypass keeps a symmetric grip without upgrading a legacy anchor.
  const { x, y } = symmetric ? rectFromCenter(center, size) : rect;
  return { itemId, x, y, ...size };
}

export function resizeChanged({ rect }, change) {
  const point = change.positionAnchor === 'center' ? centerOf(rect) : rect;
  return change.width !== rect.width || change.height !== rect.height
    || change.x !== point.x || change.y !== point.y;
}

export function resetCardSize(item) {
  return {
    itemId: item.id, x: item.x, y: item.y, width: null, height: null,
    ...(item.position_anchor === 'center' && { positionAnchor: 'center' }),
  };
}
