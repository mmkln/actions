import { gridDimension } from './grid.js';

// Outer dimensions in world coordinates. Leave room for a label and a line
// of text even at the narrowest part of each contour.
const minimums = {
  arrow: [240, 112],
  hexagon: [266, 136],
  ellipse: [220, 136],
  capsule: [260, 136],
  text: [150, 112],
  source: [228, 144],
  rectangle: [200, 108],
};

export function manualSize(item) {
  return Number.isFinite(item.width) && Number.isFinite(item.height)
    ? { width: item.width, height: item.height }
    : null;
}

export function clampCardSize(size, appearance, snap = false) {
  const key = appearance?.layout === 'source' ? 'source' : appearance?.shape;
  const [minWidth, minHeight] = minimums[key] ?? minimums.rectangle;
  const clamp = snap ? gridDimension : (value, min) => Math.min(4096, Math.max(min, Math.round(value)));
  return {
    width: clamp(size.width, minWidth),
    height: clamp(size.height, minHeight),
  };
}

export function resizeCard(origin, delta, appearance, snap = false) {
  const factor = (origin.centered ?? snap) ? 2 : 1;
  return clampCardSize({
    width: origin.width + delta.x * factor,
    height: origin.height + delta.y * factor,
  }, appearance, snap);
}
