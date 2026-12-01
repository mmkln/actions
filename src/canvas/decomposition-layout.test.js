import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DECOMPOSITION_CARD_SIZE,
  layoutDecomposition,
} from './decomposition-layout.js';

test('centers a root above a stable row of children and the add control', () => {
  const layout = layoutDecomposition({
    root: { id: 'root' },
    children: [{ id: 'one' }, { id: 'two' }],
  });

  const root = layout.positions.get('root');
  const one = layout.positions.get('one');
  const two = layout.positions.get('two');
  assert.equal(
    root.x + (DECOMPOSITION_CARD_SIZE.root.width / 2),
    layout.bounds.width / 2,
  );
  assert.ok(one.x < two.x);
  assert.ok(two.x < layout.addStep.x);
  assert.equal(one.y, 288);
  assert.deepEqual(layout.addStep, {
    x: 516,
    y: 288,
    ...DECOMPOSITION_CARD_SIZE.addStep,
  });
});
