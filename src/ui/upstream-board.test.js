import assert from 'node:assert/strict';
import test from 'node:test';

import { upstreamDropPosition } from './upstream-board.js';

const actions = [
  { id: 'one' },
  { id: 'hidden' },
  { id: 'three' },
];

test('maps a filtered insertion point to the full upstream order', () => {
  const visibleActions = [actions[0], actions[2]];

  assert.equal(
    upstreamDropPosition(actions, visibleActions, 1, 'external'),
    2,
  );
  assert.equal(
    upstreamDropPosition(actions, visibleActions, 2, 'external'),
    3,
  );
});

test('excludes the dragged action while resolving its new rank', () => {
  const visibleActions = [actions[0], actions[2]];

  assert.equal(
    upstreamDropPosition(actions, visibleActions, 1, 'one'),
    2,
  );
});
