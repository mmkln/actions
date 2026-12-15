import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getOutgoingTargetIds,
  normalizeConnection,
} from './connections.js';

test('normalizes backend connection fields for the canvas engine', () => {
  const connection = normalizeConnection({
    id: 'connection-id',
    source_item_id: 'source-id',
    target_item_id: 'target-id',
  });

  assert.deepEqual(connection, {
    id: 'connection-id',
    sourceId: 'source-id',
    origin: 'actions',
    targetId: 'target-id',
    kind: 'related',
    spacing: 'normal',
    position: 0,
  });
});

test('filters and orders typed outgoing relations', () => {
  assert.deepEqual(getOutgoingTargetIds([
    { sourceId: 'a', targetId: 'c', kind: 'decomposes', position: 1 },
    { sourceId: 'a', targetId: 'z', kind: 'related', position: 0 },
    { sourceId: 'a', targetId: 'b', kind: 'decomposes', position: 0 },
  ], 'a', 'decomposes'), ['b', 'c']);
});

test('returns only outgoing targets for one source', () => {
  assert.deepEqual(getOutgoingTargetIds([
    { sourceId: 'a', targetId: 'b' },
    { sourceId: 'c', targetId: 'd' },
    { sourceId: 'a', targetId: 'e' },
  ], 'a'), ['b', 'e']);
});
