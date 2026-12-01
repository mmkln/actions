import assert from 'node:assert/strict';
import test from 'node:test';

import { createResourceSearchSession } from './session.js';

function nextTurn() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

test('search session owns criteria, caching, and action-only requests', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: globalThis,
  });

  let currentTime = 100;
  const calls = [];
  const snapshots = [];
  const session = createResourceSearchSession({
    catalogApi: {
      async search(request) {
        calls.push(request);
        return {
          results: [{ kind: 'action', resource_id: `a-${calls.length}` }],
        };
      },
    },
    debounceMs: 0,
    ttlMs: 50,
    now: () => currentTime,
    onChange: (snapshot) => snapshots.push(snapshot),
  });

  try {
    session.ensureFresh({ query: 'launch', kinds: ['action'] });
    await nextTurn();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].query, 'launch');
    assert.deepEqual(calls[0].kinds, ['action']);
    assert.equal(session.getSnapshot().status, 'success');

    session.ensureFresh({ query: 'launch', kinds: ['action'] });
    await nextTurn();
    assert.equal(calls.length, 1);

    currentTime = 200;
    session.ensureFresh({ query: 'launch', kinds: ['action'] });
    await nextTurn();
    assert.equal(calls.length, 2);
    assert.equal(session.getSnapshot().results[0].resource_id, 'a-2');
    assert.ok(snapshots.length > 0);
  } finally {
    session.destroy();
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
  }
});
