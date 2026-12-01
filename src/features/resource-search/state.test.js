import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createResourceSearchState,
  failResourceSearch,
  finishResourceSearch,
  refreshResourceSearch,
  startResourceSearch,
  upsertResourceSearchResult,
} from './state.js';

test('resource search state ignores stale responses and preserves cached results on refresh failure', () => {
  const idle = createResourceSearchState(3, 'debouncing');
  const loading = startResourceSearch(idle, 3);
  const complete = finishResourceSearch(
    loading,
    3,
    { results: [{ kind: 'action', resource_id: 'a-1' }] },
    100,
  );
  const refreshing = refreshResourceSearch(complete);
  const failed = failResourceSearch(refreshing, refreshing.requestId, new Error('offline'));

  assert.equal(loading.status, 'loading');
  assert.equal(complete.completedAt, 100);
  assert.equal(failed.status, 'success');
  assert.equal(failed.results.length, 1);
  assert.equal(finishResourceSearch(failed, 999, { results: [] }), failed);
});

test('upserting a resource keeps one newest catalog result', () => {
  const resource = { kind: 'action', resource_id: 'a-1', title: 'Draft' };
  const state = upsertResourceSearchResult(
    {
      ...createResourceSearchState(),
      results: [{ ...resource, title: 'Old' }],
    },
    resource,
  );

  assert.deepEqual(state.results, [resource]);
});
