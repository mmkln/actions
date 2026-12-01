import assert from 'node:assert/strict';
import test from 'node:test';

import { createUpstreamApi } from './upstream-api.js';

test('uses the upstream action endpoints', async () => {
  const requests = [];
  const api = createUpstreamApi({
    request: async (url, options = {}) => {
      requests.push({ url, options });
      return { results: [] };
    },
  });

  await api.list();
  await api.create('Shape the next step');
  await api.move({
    actionId: 'action/id',
    stage: 'shape',
    position: 2,
    baseRevision: 4,
  });

  assert.equal(requests[0].url, '/actions/upstream/');
  assert.equal(requests[1].url, '/actions/');
  assert.equal(requests[1].options.method, 'POST');
  assert.deepEqual(JSON.parse(requests[1].options.body), {
    title: 'Shape the next step',
  });
  assert.equal(
    requests[2].url,
    '/actions/action%2Fid/upstream/',
  );
  assert.equal(requests[2].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(requests[2].options.body), {
    stage: 'shape',
    position: 2,
    base_revision: 4,
  });
});
