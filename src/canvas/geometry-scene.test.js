import assert from 'node:assert/strict';
import test from 'node:test';

import { buildGeometryScene } from './geometry-scene.js';

const cards = new Map([
  ['member', { id: 'member', x: 10, y: 20, width: 180, height: 80 }],
  ['target', { id: 'target', x: 400, y: 20, width: 180, height: 80 }],
]);

test('builds regions and connection geometry from one canvas snapshot', () => {
  const scene = buildGeometryScene({
    items: [
      { id: 'vector', kind: 'vector', x: 0, y: 0 },
      { id: 'member', kind: 'action', vector_item_id: 'vector' },
      { id: 'target', kind: 'thought', vector_item_id: null },
    ],
    connections: [{ id: 'edge', sourceId: 'member', targetId: 'target' }],
    getCardRect: (id) => cards.get(id) ?? null,
    getVectorTitle: () => 'Product',
  });

  assert.equal(scene.regions.length, 1);
  assert.deepEqual(scene.cards, [
    { ...cards.get('member'), kind: 'action' },
    { ...cards.get('target'), kind: 'thought' },
  ]);
  assert.equal(scene.regions[0].title, 'Product');
  assert.equal(scene.regions[0].isEmpty, false);
  assert.deepEqual(scene.regions[0].allMemberIds, ['vector', 'member']);
  assert.equal(scene.edges.length, 1);
  assert.deepEqual(scene.edges[0].geometry.start, { x: 190, y: 60 });
});

test('represents an empty vector through its own stable anchor', () => {
  const scene = buildGeometryScene({
    items: [{ id: 'vector', kind: 'vector', x: 50, y: 70 }],
    connections: [],
    getCardRect: () => null,
    getVectorTitle: () => 'Health',
  });

  assert.equal(scene.regions[0].isEmpty, true);
  assert.deepEqual(scene.cards, []);
  assert.deepEqual(scene.regions[0].allMemberIds, ['vector']);
  assert.deepEqual(scene.regions[0].islands[0].memberIds, ['vector']);
});
