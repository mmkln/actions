import assert from 'node:assert/strict';
import test from 'node:test';

import { buildDecompositionTreeGeometry } from './decomposition-geometry.js';

test('builds one trunk and one branch per child', () => {
  const tree = buildDecompositionTreeGeometry({
    root: { x: 100, y: 0, width: 200, height: 80 },
    children: [
      { x: 0, y: 220, width: 160, height: 70 },
      { x: 260, y: 220, width: 160, height: 70 },
    ],
  });

  assert.equal(tree.segments.length, 4);
  assert.deepEqual(tree.points[0], { x: 200, y: 80 });
  assert.equal(tree.points.length, 3);
});
