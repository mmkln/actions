import assert from 'node:assert/strict';
import test from 'node:test';

import { buildSequenceGeometry } from './sequence-geometry.js';

test('builds a curved segment between every adjacent sequence node', () => {
  const rectangles = new Map([
    ['one', { x: 0, y: 0, width: 100, height: 50 }],
    ['two', { x: 150, y: 10, width: 120, height: 60 }],
  ]);
  const geometry = buildSequenceGeometry({
    steps: [
      { item: { id: 'one' }, state: 'done' },
      { item: { id: 'two' }, state: 'current' },
    ],
    getCardRect: (id) => rectangles.get(id),
  });

  assert.equal(geometry.nodes.length, 2);
  assert.equal(geometry.segments.length, 1);
  assert.equal(geometry.nodes[0].x, 50);
  assert.equal(geometry.segments[0].state, 'done');
});
