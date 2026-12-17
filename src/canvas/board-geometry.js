import { snapPoint } from './grid.js';

export function centerOf({ x, y, width, height }) {
  return { x: x + width / 2, y: y + height / 2 };
}

export function rectFromCenter({ x, y }, { width, height }) {
  return { x: x - width / 2, y: y - height / 2, width, height };
}

export function resolveBoardRect(item, { width, height }) {
  return item.position_anchor === 'center'
    ? rectFromCenter(item, { width, height })
    : { x: item.x, y: item.y, width, height };
}

export function moveOrigin(item, rect, upgrade) {
  const center = centerOf(rect);
  return upgrade || item.position_anchor === 'center'
    ? { ...center, positionAnchor: 'center', center }
    : { x: item.x, y: item.y, center };
}

// Apply one translation to the whole selection. Islands have no primary card.
export function moveDelta({ dx, dy }, scale, anchor, snap) {
  const delta = { x: dx / scale, y: dy / scale };
  if (!snap) return delta;
  if (!anchor) return snapPoint(delta);
  const target = snapPoint({ x: anchor.x + delta.x, y: anchor.y + delta.y });
  return { x: target.x - anchor.x, y: target.y - anchor.y };
}
