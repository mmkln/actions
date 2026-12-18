import assert from 'node:assert/strict';
import test from 'node:test';
import { createActionGraphApi } from './action-graph-api.js';

test('graph endpoints send action IDs, omit temporal positions, and delete only a relation', async () => {
  const calls = [];
  const api = createActionGraphApi({
    request(path, { method = 'GET', body, signal }) {
      calls.push([path, method, body ? JSON.parse(body) : signal]);
    },
  });
  const { signal } = new AbortController();
  await api.getGraph({ signal });
  for (const kind of ['sequence', 'blocking', 'decomposition']) {
    await api.createRelation({ sourceId: 'A', targetId: 'B', kind, position: 0 });
  }
  await api.moveRelation('edge', 1);
  await api.deleteRelation('edge');
  const ids = { source_id: 'A', target_id: 'B' };
  assert.deepEqual(calls, [
    ['/actions/graph/', 'GET', signal],
    ['/actions/relations/', 'POST', { ...ids, kind: 'sequence' }],
    ['/actions/relations/', 'POST', { ...ids, kind: 'blocking' }],
    ['/actions/relations/', 'POST', { ...ids, kind: 'decomposition', position: 0 }],
    ['/actions/relations/edge/', 'PATCH', { position: 1 }],
    ['/actions/relations/edge/', 'DELETE', undefined],
  ]);
});
