import assert from 'node:assert/strict';
import test from 'node:test';

import { projectSequence } from './sequence-projection.js';

const root = { id: 'root', kind: 'action' };
const first = { id: 'first', kind: 'action' };
const second = { id: 'second', kind: 'action' };
const third = { id: 'third', kind: 'action' };
const items = [root, first, second, third];
const connections = [
  { id: 'c-2', sourceId: 'root', targetId: 'second', kind: 'decomposes', position: 1 },
  { id: 'c-1', sourceId: 'root', targetId: 'first', kind: 'decomposes', position: 0 },
  { id: 'c-3', sourceId: 'root', targetId: 'third', kind: 'decomposes', position: 2 },
];

test('projects ordered execution states from decomposition steps', () => {
  const projection = projectSequence({
    items,
    connections,
    rootItemId: 'root',
    getResource: (item) => ({ completed: item.id === 'first' }),
  });

  assert.deepEqual(
    projection.steps.map(({ item, state, number }) => ({ id: item.id, state, number })),
    [
      { id: 'first', state: 'done', number: 1 },
      { id: 'second', state: 'current', number: 2 },
      { id: 'third', state: 'next', number: 3 },
    ],
  );
});

test('returns null for a missing sequence root', () => {
  assert.equal(projectSequence({
    items,
    connections,
    rootItemId: 'missing',
    getResource: () => ({}),
  }), null);
});
