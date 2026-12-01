import assert from 'node:assert/strict';
import test from 'node:test';

import { projectDecomposition } from './decomposition-projection.js';

test('projects one ordered level of action decomposition', () => {
  const root = { id: 'root', kind: 'action' };
  const first = { id: 'first', kind: 'action' };
  const second = { id: 'second', kind: 'action' };
  const projection = projectDecomposition({
    rootItemId: 'root',
    items: [root, first, second, { id: 'thought', kind: 'thought' }],
    connections: [
      { id: 'two', sourceId: 'root', targetId: 'second', kind: 'decomposes', position: 1 },
      { id: 'one', sourceId: 'root', targetId: 'first', kind: 'decomposes', position: 0 },
      { id: 'ignored', sourceId: 'root', targetId: 'thought', kind: 'related', position: 0 },
    ],
  });

  assert.equal(projection.root, root);
  assert.deepEqual(projection.children, [first, second]);
  assert.deepEqual(projection.items, [root, first, second]);
});

test('rejects a missing or non-action root', () => {
  assert.equal(projectDecomposition({ items: [], connections: [], rootItemId: 'x' }), null);
  assert.equal(projectDecomposition({
    items: [{ id: 'x', kind: 'thought' }],
    connections: [],
    rootItemId: 'x',
  }), null);
});
