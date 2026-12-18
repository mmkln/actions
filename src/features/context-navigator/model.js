import { MINIMUM_CANVAS_SCALE } from '../../canvas/viewport-controller.js';

export const SLOT_COUNT = 6;
export const MENU_SIZE = 520;
export const INNER_RADIUS = 112;
export const OUTER_RADIUS = 250;
export const LABEL_RADIUS = 184;
export const MOVEMENT_THRESHOLD = 8;
const SECTOR_HALF_ANGLE = 29;

export function normalizeSlots(slots, contexts) {
  const available = new Set(contexts.map(({ id }) => id));
  const used = new Set();
  return Array.from({ length: SLOT_COUNT }, (_, index) => {
    const id = slots?.[index];
    if (!available.has(id) || used.has(id)) return null;
    used.add(id);
    return id;
  });
}

export function searchContexts(contexts, query) {
  const normalize = (text) => String(text).normalize('NFKC').toLocaleLowerCase().trim();
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return contexts.filter(({ title }) => words.every((word) => normalize(title).includes(word)))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function slotAtPoint(point, center) {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const radius = Math.hypot(dx, dy);
  if (radius < INNER_RADIUS || radius > OUTER_RADIUS) return null;
  const angle = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360;
  const index = Math.round(angle / 60) % SLOT_COUNT;
  const distance = Math.abs(((angle - index * 60 + 540) % 360) - 180);
  return distance <= SECTOR_HALF_ANGLE ? index : null;
}

export function menuPosition(point, size) {
  const compact = size.width < 600 || size.height < 630;
  const halfWidth = compact ? Math.min(210, (size.width - 32) / 2) : MENU_SIZE / 2;
  const halfHeight = compact ? Math.min(250, (size.height - 80) / 2) : MENU_SIZE / 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  return {
    compact,
    center: {
      x: clamp(point.x, halfWidth + 16, size.width - halfWidth - 16),
      y: clamp(point.y, halfHeight + 16, size.height - halfHeight - 60),
    },
  };
}

export function sectorPolygon(index) {
  const points = [];
  function add(radius, degrees) {
    const angle = degrees * Math.PI / 180;
    points.push(`${50 + Math.cos(angle) * radius / MENU_SIZE * 100}% ${50 + Math.sin(angle) * radius / MENU_SIZE * 100}%`);
  }
  const start = index * 60 - 90 - SECTOR_HALF_ANGLE;
  for (let step = 0; step <= 16; step += 1) add(OUTER_RADIUS, start + step * SECTOR_HALF_ANGLE * 2 / 16);
  for (let step = 16; step >= 0; step -= 1) add(INNER_RADIUS, start + step * SECTOR_HALF_ANGLE * 2 / 16);
  return `polygon(${points.join(',')})`;
}

export function sectorOutline(index) {
  const start = (index * 60 - 90 - SECTOR_HALF_ANGLE) * Math.PI / 180;
  const end = (index * 60 - 90 + SECTOR_HALF_ANGLE) * Math.PI / 180;
  const point = (radius, angle) => `${MENU_SIZE / 2 + Math.cos(angle) * radius} ${MENU_SIZE / 2 + Math.sin(angle) * radius}`;
  return `M ${point(OUTER_RADIUS, start)} A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 0 1 ${point(OUTER_RADIUS, end)} L ${point(INNER_RADIUS, end)} A ${INNER_RADIUS} ${INNER_RADIUS} 0 0 0 ${point(INNER_RADIUS, start)} Z`;
}

// Reuse rendered geometry. Include labels; do not measure or move cards here.
export function contextTargetBounds(geometry, viewport) {
  const islands = geometry?.islands ?? [];
  if (!islands.length) return null;
  const rectangles = islands.map(({ bounds, label, memberIds }) => ({
    left: Math.min(bounds.minX, label ? label.x - 12 : bounds.minX),
    top: Math.min(bounds.minY, label ? label.y - label.height / 2 : bounds.minY),
    right: Math.max(bounds.maxX, label ? label.x + label.width + 12 : bounds.maxX),
    bottom: Math.max(bounds.maxY, label ? label.y + label.height / 2 : bounds.maxY),
    count: memberIds.length,
    key: [...memberIds].sort().join(','),
  }));
  function union(entries) {
    const x = Math.min(...entries.map((r) => r.left));
    const y = Math.min(...entries.map((r) => r.top));
    return {
      x, y,
      width: Math.max(...entries.map((r) => r.right)) - x,
      height: Math.max(...entries.map((r) => r.bottom)) - y,
    };
  }
  const all = union(rectangles);
  const fit = Math.min((viewport.width - 192) / Math.max(1, all.width), (viewport.height - 192) / Math.max(1, all.height));
  if (fit >= MINIMUM_CANVAS_SCALE || rectangles.length === 1) return all;
  const primary = rectangles.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))[0];
  return union([primary]);
}
