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

test('HTML error responses preserve the HTTP status without exposing the page', async () => {
  const api = client(new Response('<html>Not found</html>', { status: 404 }));
  await assert.rejects(api.request('/catalog/resources/thought/missing/'), (error) => {
    assert.ok(error instanceof ActionsApiError);
    assert.equal(error.status, 404);
    assert.equal(error.payload, null);
    assert.doesNotMatch(error.message, /html|SyntaxError/);
    return true;
  });
});

test('invalid successful JSON never looks like a successful API result', async () => {
  const api = client(new Response('<html>Proxy page</html>', { status: 200 }));
  await assert.rejects(api.request('/test/'), /invalid response/);
});

test('JSON validation errors and empty successful responses keep their contracts', async () => {
  const errorApi = client(new Response(JSON.stringify({ detail: 'Invalid type', knowledge_kind: ['Unknown type.'] }), { status: 400 }));
  await assert.rejects(errorApi.request('/test/'), (error) => {
    assert.equal(error.status, 400);
    assert.deepEqual(error.payload.knowledge_kind, ['Unknown type.']);
    assert.equal(error.message, 'Invalid type');
    return true;
  });
  assert.equal(await client(new Response(null, { status: 204 })).request('/test/'), null);
});
