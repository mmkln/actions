import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createMinimapProjection,
  getMinimapBounds,
  getVisibleWorldRect,
} from './minimap-projection.js';

test('calculates the visible canvas rectangle in world coordinates', () => {
  assert.deepEqual(
    getVisibleWorldRect(
      { x: -200, y: -100, scale: 0.5 },
      { width: 1000, height: 600 },
    ),
    { x: 400, y: 200, width: 2000, height: 1200 },
  );
});

test('includes cards, context islands, and the viewport in minimap bounds', () => {
  const bounds = getMinimapBounds({
    cards: [{ x: -40, y: 20, width: 80, height: 50 }],
    regions: [{
      islands: [{ bounds: { minX: 120, minY: -30, maxX: 250, maxY: 90 } }],
    }],
  }, { x: 10, y: 10, width: 100, height: 100 });

  assert.deepEqual(bounds, { x: -40, y: -30, width: 290, height: 140 });
});

test('converts world coordinates to minimap coordinates and back', () => {
  const projection = createMinimapProjection(
    { x: -100, y: 50, width: 800, height: 500 },
    220,
    122,
  );
  const mapped = projection.worldToMap(250, 300);
  const restored = projection.mapToWorld(mapped.x, mapped.y);

  assert.ok(Math.abs(restored.x - 250) < 0.001);
  assert.ok(Math.abs(restored.y - 300) < 0.001);
});
