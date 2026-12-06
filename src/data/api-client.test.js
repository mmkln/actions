import assert from 'node:assert/strict';
import test from 'node:test';
import { ActionsApiError, createApiClient } from './api-client.js';

function client(response) {
  return createApiClient({
    apiBaseUrl: 'https://actions.example/api/v1',
    authSession: { getAccessToken: async () => 'test' },
    fetchImpl: async () => response,
  });
}

test('HTML 404 from an older BFF preserves the status used by connection capability checks', async () => {
  const api = client(new Response('<html>Not found</html>', { status: 404 }));
  await assert.rejects(api.request('/integrations/flying-thoughts/connection/'), (error) => {
    assert.ok(error instanceof ActionsApiError);
    assert.equal(error.status, 404);
    assert.equal(error.payload, null);
    assert.doesNotMatch(error.message, /html|SyntaxError/);
    return true;
  });
});

test('invalid successful JSON never looks like a successful connection', async () => {
  const api = client(new Response('<html>Proxy page</html>', { status: 200 }));
  await assert.rejects(api.request('/test/'), /invalid response/);
});

test('JSON validation errors and empty successful responses keep their contracts', async () => {
  const errorApi = client(new Response(JSON.stringify({ detail: 'Reconnect', code: 'thoughts_connection_required' }), { status: 428 }));
  await assert.rejects(errorApi.request('/test/'), (error) => {
    assert.equal(error.status, 428);
    assert.equal(error.payload.code, 'thoughts_connection_required');
    assert.equal(error.message, 'Reconnect');
    return true;
  });
  assert.equal(await client(new Response(null, { status: 204 })).request('/test/'), null);
});
