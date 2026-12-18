// All dimensions here are world units. The camera only projects the grid.
export const GRID_STEP = 15;
// Symmetric resizing moves each edge by one grid step.
export const RESIZE_STEP = GRID_STEP * 2;

export function snapValue(value, step = GRID_STEP) {
  return Math.round(value / step) * step || 0;
}

export function snapPoint({ x, y }) {
  return { x: snapValue(x), y: snapValue(y) };
}

export function gridDimension(value, minimum, maximum = 4096) {
  const lower = Math.ceil(minimum / RESIZE_STEP) * RESIZE_STEP;
  const upper = Math.floor(maximum / RESIZE_STEP) * RESIZE_STEP;
  return Math.max(lower, Math.min(upper, snapValue(value, RESIZE_STEP)));
}

export function gridAutoSize({ width, height }) {
  const up = value => Math.ceil(value / RESIZE_STEP) * RESIZE_STEP;
  return { width: up(width), height: up(height) };
}
