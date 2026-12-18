import assert from 'node:assert/strict';
import test from 'node:test';

import { buildContextRegion, regionContainsPoint } from './context-region-geometry.js';

function rectangle(id, x, y, width = 180, height = 80) {
  return { id, x, y, width, height };
}

test('leaves approximately 110 world pixels around a single card', () => {
  const member = rectangle('one', 100, 200, 280, 96);
  const [island] = buildContextRegion([member]);
  const { bounds } = island;
  const clearances = [
    member.x - bounds.minX,
    member.y - bounds.minY,
    bounds.maxX - (member.x + member.width),
    bounds.maxY - (member.y + member.height),
  ];

  // The sampled and smoothed contour is not an exact rectangle.
  for (const clearance of clearances) {
    assert.ok(clearance >= 106 && clearance <= 114, `Unexpected clearance: ${clearance}`);
  }
  assert.equal(regionContainsPoint(island, { x: member.x - 100, y: 248 }), true);
  assert.equal(regionContainsPoint(island, { x: member.x - 120, y: 248 }), false);
});

test('builds one adaptive island around nearby members', () => {
  const islands = buildContextRegion([
    rectangle('one', 0, 0),
    rectangle('two', 230, 20),
  ]);

  assert.equal(islands.length, 1);
  assert.deepEqual(new Set(islands[0].memberIds), new Set(['one', 'two']));
  assert.equal(regionContainsPoint(islands[0], { x: 90, y: 40 }), true);
});

test('keeps distant members as separate islands of the same context', () => {
  const islands = buildContextRegion([
    rectangle('one', 0, 0),
    rectangle('two', 800, 0),
  ]);

  assert.equal(islands.length, 2);
  assert.deepEqual(
    new Set(islands.flatMap(({ memberIds }) => memberIds)),
    new Set(['one', 'two']),
  );
});
