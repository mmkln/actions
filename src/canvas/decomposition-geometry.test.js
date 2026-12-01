import assert from 'node:assert/strict';
import test from 'node:test';

import { buildDecompositionTreeGeometry } from './decomposition-geometry.js';

test('builds one rounded path per decomposition branch', () => {
  const tree = buildDecompositionTreeGeometry({
    root: { x: 100, y: 0, width: 200, height: 80 },
    children: [
      { x: 0, y: 220, width: 160, height: 70 },
      { x: 260, y: 220, width: 160, height: 70 },
    ],
  });

  assert.equal(tree.paths.length, 2);
  assert.deepEqual(tree.points[0], { x: 200, y: 80 });
  assert.equal(tree.points.length, 3);
  tree.paths.forEach((path) => {
    assert.deepEqual(path.start, { x: 200, y: 80 });
    assert.equal(
      path.commands.filter(({ type }) => type === 'quadratic').length,
      2,
    );
    assert.deepEqual(path.commands.at(-1).to.y, 220);
  });
});

test('keeps a centered child on a direct vertical path', () => {
  const tree = buildDecompositionTreeGeometry({
    root: { x: 100, y: 0, width: 200, height: 80 },
    children: [{ x: 120, y: 220, width: 160, height: 70 }],
  });

  assert.deepEqual(tree.paths[0].commands, [
    { type: 'line', to: { x: 200, y: 220 } },
  ]);
});
