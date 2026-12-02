import assert from 'node:assert/strict';
import test from 'node:test';

import {
  changeUpstreamQuery,
  completeUpstreamLoad,
  createUpstreamState,
  matchesUpstreamQuery,
  moveUpstreamItem,
} from './upstream-state.js';

const items = [
  {
    id: 'one',
    title: 'First action',
    upstream_stage: 'inbox',
    upstream_rank: 0,
  },
  {
    id: 'two',
    title: 'Second action',
    upstream_stage: 'inbox',
    upstream_rank: 1,
  },
  {
    id: 'three',
    title: 'Ready action',
    upstream_stage: 'ready',
    upstream_rank: 0,
  },
];

test('moves and re-ranks an action across upstream stages', () => {
  const state = completeUpstreamLoad(createUpstreamState(), items);
  const moved = moveUpstreamItem(state, {
    actionId: 'two',
    stage: 'ready',
    position: 0,
  });

  assert.deepEqual(
    moved.items.map(({ id, upstream_stage, upstream_rank }) => ({
      id,
      upstream_stage,
      upstream_rank,
    })),
    [
      { id: 'one', upstream_stage: 'inbox', upstream_rank: 0 },
      { id: 'two', upstream_stage: 'ready', upstream_rank: 0 },
      { id: 'three', upstream_stage: 'ready', upstream_rank: 1 },
    ],
  );
});

test('reorders an action inside one upstream stage', () => {
  const state = completeUpstreamLoad(createUpstreamState(), items);
  const moved = moveUpstreamItem(state, {
    actionId: 'two',
    stage: 'inbox',
    position: 0,
  });

  assert.deepEqual(
    moved.items.filter(({ upstream_stage }) => upstream_stage === 'inbox')
      .map(({ id, upstream_rank }) => ({ id, upstream_rank })),
    [
      { id: 'two', upstream_rank: 0 },
      { id: 'one', upstream_rank: 1 },
    ],
  );
});

test('stores the upstream search query without replacing loaded items', () => {
  const state = completeUpstreamLoad(createUpstreamState(), items);
  const changed = changeUpstreamQuery(state, 'second');

  assert.equal(changed.query, 'second');
  assert.deepEqual(changed.items, items);
});

test('matches upstream actions by title case-insensitively', () => {
  assert.equal(matchesUpstreamQuery(items[1], 'SECOND'), true);
  assert.equal(matchesUpstreamQuery(items[1], 'missing'), false);
  assert.equal(matchesUpstreamQuery(items[1], '  '), true);
});
