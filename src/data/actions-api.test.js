import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiClient } from './api-client.js';
import { createActionsApi } from './actions-api.js';

test('loads the authenticated canvas from the BFF', async () => {
  const requests = [];
  const apiClient = createApiClient({
    apiBaseUrl: 'http://actions.test/api/v1',
    authSession: {
      getAccessToken: async () => 'access-token',
      clear() {},
    },
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      return new Response(JSON.stringify({ revision: 1, items: [], geometry_version: 2 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  const api = createActionsApi({ request: apiClient.request });

  const canvas = await api.getCanvas();

  assert.equal(canvas.revision, 1);
  assert.equal(requests[0].url, 'http://actions.test/api/v1/canvas/?geometry=2&contract=2');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer access-token');
});

test('maps frontend layout fields to the backend contract', async () => {
  let requestBody;
  const apiClient = createApiClient({
    apiBaseUrl: 'http://actions.test/api/v1',
    authSession: {
      getAccessToken: async () => 'access-token',
      clear() {},
    },
    fetchImpl: async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({ revision: 3 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  const api = createActionsApi({ request: apiClient.request });

  await api.updateLayout({
    baseRevision: 2,
    changes: [{
      itemId: 'item-id',
      positionAnchor: 'center',
      x: 120,
      y: 240,
      contextItemId: 'context-item-id',
    }],
  });

  assert.deepEqual(requestBody, {
    base_revision: 2,
    changes: [{
      item_id: 'item-id',
      position_anchor: 'center',
      x: 120,
      y: 240,
      context_item_id: 'context-item-id',
    }],
  });
});

test('layout distinguishes resize, reset and ordinary movement', async () => {
  const api = createActionsApi({ request: (_, options) => JSON.parse(options.body) });
  const { changes } = await api.updateLayout({ baseRevision: 7, changes: [
    { itemId: 'a', x: 10, y: 25, width: 350, height: 220 },
    { itemId: 'b', x: 0, y: 0, width: null, height: null },
    { itemId: 'c', x: 0, y: 0 },
  ] });
  assert.deepEqual(changes, [
    { item_id: 'a', x: 10, y: 25, width: 350, height: 220 },
    { item_id: 'b', x: 0, y: 0, width: null, height: null },
    { item_id: 'c', x: 0, y: 0 },
  ]);
});

test('replaces one item’s connections with the backend revision contract', async () => {
  let requestUrl;
  let requestMethod;
  let requestBody;
  const api = createActionsApi({
    request: async (url, options) => {
      requestUrl = url;
      requestMethod = options.method;
      requestBody = JSON.parse(options.body);
      return { revision: 7, connections: [] };
    },
  });

  await api.replaceConnections({
    sourceItemId: 'source-id',
    baseRevision: 6,
    targetItemIds: ['target-one', 'target-two'],
  });

  assert.equal(requestUrl, '/canvas/items/source-id/connections/?contract=2');
  assert.equal(requestMethod, 'PUT');
  assert.deepEqual(requestBody, {
    base_revision: 6,
    target_item_ids: ['target-one', 'target-two'],
  });
});

test('removes and restores one canvas item through the undo contract', async () => {
  const requests = [];
  const api = createActionsApi({
    request: async (url, options) => {
      requests.push({ url, options });
      return {};
    },
  });

  await api.removeItem('item-id');
  await api.restoreItem('signed-undo-token');

  assert.equal(requests[0].url, '/canvas/items/item-id/?contract=2');
  assert.equal(requests[0].options.method, 'DELETE');
  assert.equal(requests[1].url, '/canvas/items/restore/?contract=2');
  assert.equal(requests[1].options.method, 'POST');
  assert.deepEqual(JSON.parse(requests[1].options.body), {
    undo_token: 'signed-undo-token',
  });
});

test('replaces typed relations through their dedicated endpoint', async () => {
  let requestUrl;
  let requestBody;
  const api = createActionsApi({
    request: async (url, options) => {
      requestUrl = url;
      requestBody = JSON.parse(options.body);
      return { revision: 9, connections: [] };
    },
  });

  await api.replaceRelations({
    sourceItemId: 'parent-id',
    kind: 'decomposes',
    baseRevision: 8,
    targetItemIds: ['child-id'],
  });

  assert.equal(
    requestUrl,
    '/canvas/items/parent-id/relations/decomposes/?contract=2',
  );
  assert.deepEqual(requestBody, {
    base_revision: 8,
    target_item_ids: ['child-id'],
  });
});

