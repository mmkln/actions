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

export function resizeCard(origin, delta, appearance) {
  const key = appearance?.layout === 'source' ? 'source' : appearance?.shape;
  const [minWidth, minHeight] = minimums[key] ?? minimums.rectangle;
  const clamp = (value, min) => Math.min(4096, Math.max(min, Math.round(value)));
  return {
    width: clamp(origin.width + delta.x, minWidth),
    height: clamp(origin.height + delta.y, minHeight),
  };
}
