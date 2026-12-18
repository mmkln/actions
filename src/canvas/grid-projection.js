import { GRID_STEP } from './grid.js';

const MAJOR_DOT_SPACING = GRID_STEP * 2;

const GRID_WORLD_DOT_DIAMETER = 1.4;
const GRID_DOT_FEATHER_DEVICE_PIXELS = 0.5;

function positiveModulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function snapToDevicePixel(value, pixelRatio) {
  return Math.round(value * pixelRatio) / pixelRatio;
}

function projectDotGeometry(scale, pixelRatio) {
  const minimumDiameter = 1 / pixelRatio;
  const diameter = Math.max(
    minimumDiameter,
    snapToDevicePixel(GRID_WORLD_DOT_DIAMETER * scale, pixelRatio),
  );
  const radius = diameter / 2;

  return {
    radius,
    edge: radius + GRID_DOT_FEATHER_DEVICE_PIXELS / pixelRatio,
  };
}

export function projectCanvasGrid(camera, pixelRatio = 1, spacingWorld = MAJOR_DOT_SPACING) {
  const scale = Number.isFinite(camera?.scale) && camera.scale > 0
    ? camera.scale
    : 1;
  const ratio = Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1;
  // CSS radial gradients are centered in each tile. Rounding the tile
  // size would accumulate visible drift over many cells at fractional zoom.
  const spacing = spacingWorld * scale;
  const offset = value => positiveModulo((Number.isFinite(value) ? value : 0) - spacing / 2, spacing);
  const dot = projectDotGeometry(scale, ratio);

  return {
    spacing,
    offsetX: offset(camera?.x),
    offsetY: offset(camera?.y),
    dotRadius: dot.radius,
    dotEdge: dot.edge,
  };
}

export function syncCanvasGrid(viewport, camera, pixelRatio = globalThis.devicePixelRatio || 1, board = true) {
  const grid = projectCanvasGrid(camera, pixelRatio, board ? MAJOR_DOT_SPACING : 24);
  const minor = projectCanvasGrid(camera, pixelRatio, GRID_STEP);
  viewport.style.setProperty('--minor-grid-size', `${minor.spacing}px`);
  viewport.style.setProperty('--minor-grid-x', `${minor.offsetX}px`);
  viewport.style.setProperty('--minor-grid-y', `${minor.offsetY}px`);
  viewport.style.setProperty('--minor-grid-opacity', board ? Math.min(.38, Math.max(0, (minor.spacing - 6) / 12)) : 0);

  viewport.style.setProperty('--canvas-grid-size', `${grid.spacing}px`);
  viewport.style.setProperty('--canvas-grid-x', `${grid.offsetX}px`);
  viewport.style.setProperty('--canvas-grid-y', `${grid.offsetY}px`);
  viewport.style.setProperty('--canvas-grid-dot-radius', `${grid.dotRadius}px`);
  viewport.style.setProperty('--canvas-grid-dot-edge', `${grid.dotEdge}px`);
}
