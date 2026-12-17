// All dimensions here are world units. The camera only projects the grid.
export const GRID_STEP = 15;
export const GRID_MAJOR_STEP = GRID_STEP * 2;

export function snapValue(value, step = GRID_STEP) {
  return Math.round(value / step) * step || 0;
}

export function snapPoint({ x, y }) {
  return { x: snapValue(x), y: snapValue(y) };
}

export function gridDimension(value, minimum, maximum = 4096) {
  const lower = Math.ceil(minimum / GRID_MAJOR_STEP) * GRID_MAJOR_STEP;
  const upper = Math.floor(maximum / GRID_MAJOR_STEP) * GRID_MAJOR_STEP;
  return Math.max(lower, Math.min(upper, snapValue(value, GRID_MAJOR_STEP)));
}

export function gridAutoSize({ width, height }) {
  const up = value => Math.ceil(value / GRID_MAJOR_STEP) * GRID_MAJOR_STEP;
  return { width: up(width), height: up(height) };
}
