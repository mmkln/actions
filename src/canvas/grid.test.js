import test from 'node:test';
import assert from 'node:assert/strict';
import { gridAutoSize, snapPoint } from './grid.js';
import { centerOf, resolveBoardRect, moveDelta, moveOrigin } from './board-geometry.js';
import { resolveResize } from './card-transform.js';
import { translateItems } from './drag-session.js';
import { resolveCollisionFreePosition } from './placement.js';
import { createLayoutState } from './layout-state.js';

test('legacy rectangles are untouched; centers survive text reflow', () => {
  const size = { width: 213, height: 97 };
  const old = { x: -67.25, y: 121.5 };
  assert.deepEqual(resolveBoardRect(old, size), { ...old, ...size });
  const point = { x: -15, y: 15 };
  const centered = { ...point, position_anchor: 'center' };
  assert.deepEqual(gridAutoSize(size), { width: 240, height: 120 });
  for (const dimensions of [size, gridAutoSize(size)]) {
    assert.deepEqual(centerOf(resolveBoardRect(centered, dimensions)), point);
  }
});

test('one absolute snap per group, relative snap for an island, no rounding in free mode', () => {
  const a = { x: 1.25, y: -3.5 };
  const b = { x: -60, y: 45, position_anchor: 'center' };
  const origins = new Map([a, b].map((item, index) => {
    const rect = resolveBoardRect(item, { width: 241, height: 150 });
    return [String(index), moveOrigin(item, rect)];
  }));
  const sample = { dx: -47, dy: 13 };
  const delta = moveDelta(sample, .47, origins.get('0').center, true);
  const [first, second] = translateItems(origins, delta);
  assert.deepEqual(centerOf({ ...first, width: 241, height: 150 }), { x: 15, y: 105 });
  assert.equal(first.x - second.x, a.x - b.x);
  assert.equal(first.y - second.y, a.y - b.y);
  assert.equal(second.positionAnchor, 'center');
  assert.deepEqual(moveDelta(sample, .47, null, true), { x: -105, y: 30 });
  assert.equal(moveDelta(sample, .47, a, false).y, 13 / .47);
});

test('symmetric resize respects the first and last legal grid dimensions', () => {
  const rect = { x: 0, y: 0, width: 300, height: 180, appearance: { shape: 'hexagon' } };
  const origin = { itemId: 'a', rect, symmetric: true };
  const pos = { itemId: 'a', x: 150, y: 90, positionAnchor: 'center' };
  assert.deepEqual(resolveResize(origin, { x: 14, y: -14 }, { snap: true }), { ...pos, width: 330, height: 150 });
  assert.deepEqual(resolveResize(origin, { x: -500, y: 5000 }, { snap: true }), { ...pos, width: 270, height: 4080 });
});

test('anchor travels with XY through preview, cancellation and rebase', () => {
  const layout = createLayoutState();
  const legacy = { id: 'a', x: -7, y: 7, position_anchor: 'top_left' };
  const change = { itemId: 'a', x: 90, y: 60, positionAnchor: 'center' };
  layout.setPreview([{ ...change, width: 300, height: 150 }]);
  assert.equal(layout.resolve(legacy).position_anchor, 'center');
  assert.equal(layout.resolve(legacy).width, 300);
  layout.clearPreview();
  assert.deepEqual(layout.resolve(legacy), legacy);
  layout.stage([change]);
  layout.beginBatch();
  const otherEdit = { ...legacy, context_item_id: 'b' };
  assert.deepEqual(layout.reconcile([legacy], [otherEdit]).conflicts, []);
  assert.deepEqual(layout.beginBatch(), [change]);
});

test('placement searches on the grid, outside a fractional obstacle including gap', () => {
  const obstacle = { x: -82.5, y: -370.3, width: 164, height: 740 };
  const rect = resolveCollisionFreePosition({
    candidate: { x: -89, y: -27, width: 176, height: 54 },
    obstacles: [obstacle], gap: 8, snap: true,
  });
  assert.deepEqual(centerOf(rect), snapPoint(centerOf(rect)));
  assert.ok(rect.x >= 89.5 || rect.x + rect.width <= -90.5);
});
