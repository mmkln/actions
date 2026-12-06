import assert from 'node:assert/strict';
import test from 'node:test';
import { createThoughtsConnectionApi } from './thoughts-connection-api.js';

test('personal token only travels in the authenticated connection PUT body', async () => {
  const calls = [];
  const api = createThoughtsConnectionApi({ request: async (...args) => { calls.push(args); } });
  await api.status(); await api.connect('fwt_example'); await api.disconnect();
  const path = '/integrations/flying-thoughts/connection/';
  assert.deepEqual(calls, [
    [path, { cache: 'no-store' }],
    [path, { method: 'PUT', body: JSON.stringify({ token: 'fwt_example' }) }],
    [path, { method: 'DELETE' }],
  ]);
});
