import assert from 'node:assert/strict';
import test from 'node:test';

import { buildVectorRegion, regionContainsPoint } from './vector-region-geometry.js';

function rectangle(id, x, y, width = 180, height = 80) {
  return { id, x, y, width, height };
}

test('builds one adaptive island around nearby members', () => {
  const islands = buildVectorRegion([
    rectangle('one', 0, 0),
    rectangle('two', 230, 20),
  ]);

  assert.equal(islands.length, 1);
  assert.deepEqual(new Set(islands[0].memberIds), new Set(['one', 'two']));
  assert.equal(regionContainsPoint(islands[0], { x: 90, y: 40 }), true);
});

test('keeps distant members as separate islands of the same vector', () => {
  const islands = buildVectorRegion([
    rectangle('one', 0, 0),
    rectangle('two', 800, 0),
  ]);

  assert.equal(islands.length, 2);
  assert.deepEqual(
    new Set(islands.flatMap(({ memberIds }) => memberIds)),
    new Set(['one', 'two']),
  );
});
