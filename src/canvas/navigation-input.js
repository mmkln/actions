// Wheel deltas describe scrolling, whereas the camera translates the world.
// Keep device-independent input conversion separate from gesture state.
export function normalizeWheelInput(event, { width, height, lineHeight = 16 }) {
  if (event.altKey) return null;
  const mode = event.deltaMode;
  if (![0, 1, 2].includes(mode)) return null;
  const unitX = mode === 1 ? lineHeight : mode === 2 ? width : 1;
  const unitY = mode === 1 ? lineHeight : mode === 2 ? height : 1;
  const dx = event.deltaX * unitX;
  const dy = event.deltaY * unitY;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;

  if (event.ctrlKey || event.metaKey) {
    if (!dy || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return null;
    return { type: 'zoom', delta: dy, point: { x: event.clientX, y: event.clientY } };
  }
  if (!dx && !dy) return null;
  return { type: 'pan', dx: dx ? -dx : 0, dy: dy ? -dy : 0 };
}

const ARROW_DIRECTIONS = Object.freeze({
  ArrowLeft: { x: 1, y: 0 },
  ArrowRight: { x: -1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
});

export function isNavigationArrow(key) {
  return Object.hasOwn(ARROW_DIRECTIONS, key);
}

export function keyboardPanDirection(keys) {
  let x = 0;
  let y = 0;
  for (const key of keys) {
    const direction = isNavigationArrow(key) ? ARROW_DIRECTIONS[key] : null;
    if (direction) { x += direction.x; y += direction.y; }
  }
  const length = Math.hypot(x, y);
  return length ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}
