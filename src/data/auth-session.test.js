import assert from 'node:assert/strict';
import test from 'node:test';

import { createAuthSession } from './auth-session.js';


function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    value: (key) => values.get(key) ?? null,
  };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('exchanges the one-time SSO code and clears the URL fragment', async () => {
  const storage = createStorage();
  const historyCalls = [];
  const session = createAuthSession({
    apiBaseUrl: 'http://actions.test/api/v1',
    frontendUrl: 'http://frontend.test/',
    storage,
    location: {
      hash: '#sso_code=one-time-code',
      pathname: '/',
      search: '',
      assign() {},
    },
    history: {
      replaceState: (...args) => historyCalls.push(args),
    },
    documentTitle: 'Actions',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'http://actions.test/api/v1/auth/sso/exchange/');
      assert.deepEqual(JSON.parse(options.body), { code: 'one-time-code' });
      return jsonResponse({
        user: { id: 'user-id', email: 'person@example.com' },
        access: 'access-token',
        refresh: 'refresh-token',
      });
    },
  });

  const restored = await session.restore();

  assert.deepEqual(restored, {
    status: 'authenticated',
    user: { id: 'user-id', email: 'person@example.com' },
  });
  assert.equal(storage.value('actions:refresh-token:v1'), 'refresh-token');
  assert.deepEqual(historyCalls[0], [null, 'Actions', '/']);
});

test('restores a persisted session through refresh and identity validation', async () => {
  const storage = createStorage({
    'actions:refresh-token:v1': 'stored-refresh',
  });
  const requestedUrls = [];
  const session = createAuthSession({
    apiBaseUrl: 'http://actions.test/api/v1',
    frontendUrl: 'http://frontend.test/',
    storage,
    location: { hash: '', pathname: '/', search: '', assign() {} },
    history: { replaceState() {} },
    fetchImpl: async (url) => {
      requestedUrls.push(url);
      if (url.endsWith('/auth/token/refresh/')) {
        return jsonResponse({ access: 'new-access', refresh: 'rotated-refresh' });
      }
      return jsonResponse({
        user: { id: 'user-id', email: 'person@example.com' },
      });
    },
  });

  const restored = await session.restore();

  assert.equal(restored.status, 'authenticated');
  assert.deepEqual(requestedUrls, [
    'http://actions.test/api/v1/auth/token/refresh/',
    'http://actions.test/api/v1/auth/sso/me/',
  ]);
  assert.equal(storage.value('actions:refresh-token:v1'), 'rotated-refresh');
});

for (const stage of ['network', 'refresh', 'identity']) {
  test('keeps the refresh token and retries after a temporary failure: ' + stage, async () => {
    const key = 'actions:refresh-token:v1';
    const storage = createStorage({ [key]: 'old' });
    let failing = true;
    const session = createAuthSession({
      apiBaseUrl: '/api', frontendUrl: '/', storage, location: { hash: '' }, history: {},
      fetchImpl: async (url, options) => {
        if (failing && stage === 'network') throw new TypeError('offline');
        const refresh = url.endsWith('/refresh/');
        if (failing && stage === (refresh ? 'refresh' : 'identity')) return jsonResponse({}, 503);
        if (refresh) {
          assert.equal(JSON.parse(options.body).refresh, storage.value(key));
          return jsonResponse({ access: 'ok', refresh: 'rotated' });
        }
        return jsonResponse({ user: { id: '1', email: 'person@example.com' } });
      },
    });
    assert.equal((await session.restore()).status, 'error');
    assert.equal(storage.value(key), stage === 'identity' ? 'rotated' : 'old');
    failing = false;
    assert.equal((await session.restore()).status, 'authenticated');
  });
}

test('only a rejected refresh clears the session, including during API token refresh', async () => {
  const key = 'actions:refresh-token:v1';
  const storage = createStorage({ [key]: 'old' });
  let status = 429;
  const session = createAuthSession({
    apiBaseUrl: '/api', frontendUrl: '/', storage, location: { hash: '' }, history: {},
    fetchImpl: async () => jsonResponse({}, status),
  });
  await assert.rejects(session.getAccessToken());
  assert.equal(storage.value(key), 'old');
  status = 401;
  assert.equal((await session.restore()).status, 'guest');
  assert.equal(storage.value(key), null);
});

test('a late token response cannot restore a session after sign-out', async () => {
  const key = 'actions:refresh-token:v1';
  const storage = createStorage({ [key]: 'old' });
  const refresh = Promise.withResolvers();
  const session = createAuthSession({
    apiBaseUrl: '/api', frontendUrl: '/', storage, location: { hash: '' }, history: {},
    fetchImpl: async url => {
      if (url.endsWith('/refresh/')) return refresh.promise;
      throw new TypeError('Offline during sign-out');
    },
  });
  const pending = session.getAccessToken();
  await session.signOut();
  assert.equal(storage.value(key), null);
  refresh.resolve(jsonResponse({ access: 'late', refresh: 'rotated' }));
  await assert.rejects(pending);
  assert.equal(storage.value(key), null);
  await assert.rejects(session.getAccessToken());
});

test('builds an allowlisted return target for sign in and account switching', () => {
  const assigned = [];
  const session = createAuthSession({
    apiBaseUrl: 'http://actions.test/api/v1',
    frontendUrl: 'http://127.0.0.1:5173/',
    storage: createStorage(),
    location: {
      hash: '',
      pathname: '/',
      search: '',
      assign: (url) => assigned.push(url),
    },
    history: { replaceState() {} },
  });

  session.startLogin({ switchAccount: true });

  const loginUrl = new URL(assigned[0]);
  assert.equal(loginUrl.pathname, '/api/v1/auth/sso/login/');
  assert.equal(loginUrl.searchParams.get('return_to'), 'http://127.0.0.1:5173/');
  assert.equal(loginUrl.searchParams.get('switch'), '1');
});

