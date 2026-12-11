import assert from 'node:assert/strict';
import test from 'node:test';

import { createGeometryIndex } from './geometry-index.js';

function region(overrides = {}) {
  return {
    vectorItemId: 'vector',
    isEmpty: false,
    allMemberIds: ['vector', 'member'],
    islands: [{
      memberIds: ['member'],
      polygon: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
      bounds: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
      label: { x: 20, y: 0, width: 60, height: 20 },
    }],
    ...overrides,
  };
}

test('hit tests a vector island independently from its renderer', () => {
  const index = createGeometryIndex();
  index.setScene({ regions: [region()], edges: [] });

  assert.deepEqual(index.hitTestVector({ x: 50, y: 50 }), {
    type: 'vector-island',
    vectorItemId: 'vector',
    islandIndex: 0,
    islandMemberIds: ['member'],
    allMemberIds: ['vector', 'member'],
    isEmpty: false,
  });
  assert.equal(
    index.hitTestVector({ x: 50, y: 50 }, { excludeVectorItemId: 'vector' }),
    null,
  );
});

test('an empty vector always resolves to its own canvas item', () => {
  const index = createGeometryIndex();
  index.setScene({
    regions: [region({
      isEmpty: true,
      allMemberIds: ['vector'],
    })],
    edges: [],
  });

  assert.deepEqual(
    index.hitTestVector({ x: 50, y: 50 }).islandMemberIds,
    ['vector'],
  );
});

test('only vector labels start dragging, while the entire body remains a drop target', () => {
  const index = createGeometryIndex();
  index.setScene({ regions: [region()], edges: [] });
  assert.equal(index.hitTestVectorHandle({ x: 50, y: 0 }).vectorItemId, 'vector');
  assert.equal(index.hitTestVectorHandle({ x: 50, y: 50 }), null);
  assert.equal(index.hitTestVector({ x: 50, y: 50 }).vectorItemId, 'vector');
  index.setScene({ regions: [region({ isEmpty: true })], edges: [] });
  assert.deepEqual(index.hitTestVectorHandle({ x: 50, y: 0 }).islandMemberIds, ['vector']);
});

test('vector geometry is a detached snapshot and missing vectors return null', () => {
  const index = createGeometryIndex();
  index.setScene({ regions: [region()], edges: [] });
  const geometry = index.getVectorGeometry('vector');
  geometry.islands[0].bounds.minX = 999;
  geometry.islands[0].memberIds.push('injected');
  geometry.islands[0].label.x = 999;
  const next = index.getVectorGeometry('vector');
  assert.equal(next.islands[0].bounds.minX, 0);
  assert.deepEqual(next.islands[0].memberIds, ['member']);
  assert.equal(next.islands[0].label.x, 20);
  assert.equal(index.getVectorGeometry('missing'), null);
});
