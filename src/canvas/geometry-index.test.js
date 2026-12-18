import assert from 'node:assert/strict';
import test from 'node:test';

import { createGeometryIndex } from './geometry-index.js';

function region(overrides = {}) {
  return {
    contextItemId: 'context',
    isEmpty: false,
    allMemberIds: ['context', 'member'],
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

test('hit tests a context island independently from its renderer', () => {
  const index = createGeometryIndex();
  index.setScene({ regions: [region()], edges: [] });

  assert.deepEqual(index.hitTestContext({ x: 50, y: 50 }), {
    type: 'context-island',
    contextItemId: 'context',
    islandIndex: 0,
    islandMemberIds: ['member'],
    allMemberIds: ['context', 'member'],
    isEmpty: false,
  });
  assert.equal(
    index.hitTestContext({ x: 50, y: 50 }, { excludeContextItemId: 'context' }),
    null,
  );
});

test('an empty context always resolves to its own canvas item', () => {
  const index = createGeometryIndex();
  index.setScene({
    regions: [region({
      isEmpty: true,
      allMemberIds: ['context'],
    })],
    edges: [],
  });

  assert.deepEqual(
    index.hitTestContext({ x: 50, y: 50 }).islandMemberIds,
    ['context'],
  );
});

test('only context labels start dragging, while the entire body remains a drop target', () => {
  const index = createGeometryIndex();
  index.setScene({ regions: [region()], edges: [] });
  assert.equal(index.hitTestContextHandle({ x: 50, y: 0 }).contextItemId, 'context');
  assert.equal(index.hitTestContextHandle({ x: 50, y: 50 }), null);
  assert.equal(index.hitTestContext({ x: 50, y: 50 }).contextItemId, 'context');
  index.setScene({ regions: [region({ isEmpty: true })], edges: [] });
  assert.deepEqual(index.hitTestContextHandle({ x: 50, y: 0 }).islandMemberIds, ['context']);
});

test('context geometry is a detached snapshot and missing contexts return null', () => {
  const index = createGeometryIndex();
  index.setScene({ regions: [region()], edges: [] });
  const geometry = index.getContextGeometry('context');
  geometry.islands[0].bounds.minX = 999;
  geometry.islands[0].memberIds.push('injected');
  geometry.islands[0].label.x = 999;
  const next = index.getContextGeometry('context');
  assert.equal(next.islands[0].bounds.minX, 0);
  assert.deepEqual(next.islands[0].memberIds, ['member']);
  assert.equal(next.islands[0].label.x, 20);
  assert.equal(index.getContextGeometry('missing'), null);
});
