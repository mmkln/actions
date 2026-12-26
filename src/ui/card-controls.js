import { getNodeAnchor } from '../canvas/membrane/node-geometry.js';

const PORT_SIZE = 28;
const DRAG_SPACE = 32;

// Screen-space targets must never consume the middle of a small card.
export function resolveCardControls({ width, height }, scale, lockedMode) {
  const compact = lockedMode
    ? lockedMode === 'compact'
    : Math.min(width, height) * scale < PORT_SIZE + DRAG_SPACE;
  const frame = value => Math.max(value * scale + PORT_SIZE, 2 * PORT_SIZE + 4) / scale;
  return compact
    ? { compact, width: frame(width), height: frame(height) }
    : { compact };
}

function project(element, size, scale) {
  const controls = resolveCardControls(size, scale, size.lockedMode);
  const mode = controls.compact ? 'compact' : 'regular';
  if (element.dataset.controls !== mode) element.dataset.controls = mode;
  if (controls.compact) {
    element.style.setProperty('--controls-width', controls.width + 'px');
    element.style.setProperty('--controls-height', controls.height + 'px');
  }
}

// Cache measured world sizes. Pan needs no work; zoom never measures the DOM.
export function createCardControls() {
  const sizes = new Map();
  let scale = 1;
  return {
    setScale(next) {
      if (next === scale) return;
      scale = next;
      sizes.forEach((size, element) => project(element, size, scale));
    },
    sync(element, rect) {
      const { width, height, appearance } = rect;
      const previous = sizes.get(element);
      // Do not jump between the contour and the outer frame mid-gesture.
      const lockedMode = element.classList.contains('is-resizing') ? element.dataset.controls : null;
      if (previous?.width === width && previous.height === height && previous.lockedMode === lockedMode) return;
      const size = { width, height, lockedMode };
      sizes.set(element, size);
      if (appearance?.material) {
        const grip = getNodeAnchor({ ...rect, x: 0, y: 0 }, width, height, -12);
        element.style.setProperty('--grip-x', grip.x + 'px');
        element.style.setProperty('--grip-y', grip.y + 'px');
      }
      project(element, size, scale);
    },
    remove: element => sizes.delete(element),
  };
}
