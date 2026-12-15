import test from 'node:test';
import assert from 'node:assert/strict';
import { manualSize, resizeCard } from './card-resize.js';
import { buildNodeGeometry, contentBounds, getNodeAnchor } from './membrane/node-geometry.js';

test('only complete dimensions override automatic sizing', () => {
  assert.equal(manualSize({}), null);
  assert.equal(manualSize({ width: 300, height: null }), null);
  assert.deepEqual(manualSize({ width: 300, height: 190, x: 1 }), { width: 300, height: 190 });
});

test('resize is independent on both axes with contour-specific limits', () => {
  const origin = { width: 302, height: 160 };
  assert.deepEqual(resizeCard(origin, { x: 54.7, y: 0 }), { width: 357, height: 160 });
  assert.deepEqual(resizeCard(origin, { x: 0, y: 45 }), { width: 302, height: 205 });
  assert.deepEqual(resizeCard(origin, { x: -350, y: 5000 }, { shape: 'arrow' }),
    { width: 240, height: 4096 });
});

test('fixed shapes preserve bounds and valid wire anchors at extreme aspect ratios', () => {
  for (const shape of ['arrow', 'ellipse', 'capsule', 'hexagon', 'text']) {
    for (const size of [{ width: 301, height: 1173 }, { width: 900, height: 160 }]) {
      const node = buildNodeGeometry({ shape }, size);
      const rect = contentBounds(node);
      assert.deepEqual(manualSize(node), size);
      assert.ok(rect.width > 0 && rect.height > 0);
      assert.ok(node.radius < Math.min(node.rx, node.ry));
      const edge = getNodeAnchor({ ...node, x: 0, y: 0 }, 1, 0, 0);
      assert.ok(Math.abs(edge.x - size.width) < .25, shape);
    }
  }
});
