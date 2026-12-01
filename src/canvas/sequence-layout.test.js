import assert from 'node:assert/strict';
import test from 'node:test';

import { layoutSequence } from './sequence-layout.js';

test('lays sequence cards out on one shared baseline', () => {
  const steps = [
    { item: { id: 'done' }, state: 'done' },
    { item: { id: 'current' }, state: 'current' },
    { item: { id: 'next' }, state: 'next' },
  ];
  const layout = layoutSequence({ steps });

  assert.equal(layout.positions.get('done').y + layout.sizes.get('done').height, 220);
  assert.equal(layout.positions.get('current').y + layout.sizes.get('current').height, 220);
  assert.equal(layout.context.width, 360);
  assert.ok(layout.addStep.x > layout.positions.get('next').x);
});
