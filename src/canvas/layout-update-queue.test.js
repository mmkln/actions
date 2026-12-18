import assert from 'node:assert/strict';
import test from 'node:test';

import { createLayoutUpdateQueue } from './layout-update-queue.js';
import { createLayoutState } from './layout-state.js';

test('validation failure rejects the sent batch only, not a later drop', async () => {
  const committed = [];
  const invalid = [];
  const queue = createLayoutUpdateQueue({
    async persist([change]) {
      if (change.x < 0) throw Object.assign(new Error('Invalid'), { status: 400 });
    },
    onInvalid: ([change]) => invalid.push(change.x),
    onCommit: ([change]) => committed.push(change.x),
  });
  queue.enqueue({ itemId: 'a', x: -1, y: 0 });
  queue.enqueue({ itemId: 'a', x: 25, y: 0 });
  assert.equal(await queue.whenIdle(), true);
  assert.deepEqual(invalid, [-1]);
  assert.deepEqual(committed, [25]);
});

test('repeated conflicts pause instead of looping or claiming the canvas was saved', async () => {
  const layout = createLayoutState();
  const items = [{ id: 'a', x: 0, y: 0 }];
  const attempts = [];
  const queue = createLayoutUpdateQueue({
    layout,
    async persist([change]) {
      attempts.push(change.x);
      throw Object.assign(new Error('Changed elsewhere'), { status: 409 });
    },
    fetchSnapshot: async () => items,
    applySnapshot: latest => layout.reconcile(items, latest),
  });
  await queue.enqueue({ itemId: 'a', x: 30, y: 0 });
  assert.equal(await queue.whenIdle(), false);
  assert.equal(queue.isBusy(), true);
  await queue.enqueue({ itemId: 'a', x: 40, y: 0 });
  assert.deepEqual(attempts, [30, 30]);
  assert.equal(layout.resolve(items[0]).x, 40);
});

test('a late response from a cleared canvas cannot commit into another session', async () => {
  const committed = [];
  let release;
  const queue = createLayoutUpdateQueue({
    persist: ([change]) => change.itemId === 'old' && new Promise(resolve => { release = resolve; }),
    onCommit: ([change]) => committed.push(change.itemId),
  });
  const first = queue.enqueue({ itemId: 'old', x: 30, y: 0 });
  queue.clear();
  await queue.enqueue({ itemId: 'new', x: 40, y: 0 });
  release();
  await first;
  assert.deepEqual(committed, ['new']);
});

test('serializes writes without blocking newer drag results', async () => {
  const batches = [];
  let releaseFirst;
  const firstWrite = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const queue = createLayoutUpdateQueue({
    async persist(changes) {
      batches.push(changes);
      if (batches.length === 1) await firstWrite;
    },
  });

  queue.enqueue({ itemId: 'one', x: 10, y: 20 });
  queue.enqueue({ itemId: 'two', x: 30, y: 40 });
  queue.enqueue({ itemId: 'two', x: 50, y: 60 });
  releaseFirst();
  await queue.whenIdle();

  assert.deepEqual(batches, [
    [{ itemId: 'one', x: 10, y: 20 }],
    [{ itemId: 'two', x: 50, y: 60 }],
  ]);
});

test('pending moves preserve size, resets and context changes in either order', async () => {
  const batches = [];
  const queue = createLayoutUpdateQueue({ persist: async changes => batches.push(changes) });
  queue.enqueue({ itemId: 'busy', x: 0, y: 0 });
  queue.enqueue({ itemId: 'a', x: 0, y: 0, width: 450, height: 240 });
  queue.enqueue({ itemId: 'a', x: 1, y: 2 });
  queue.enqueue({ itemId: 'b', x: 3, y: 4, contextItemId: 'context' });
  queue.enqueue({ itemId: 'b', x: 3, y: 4, width: null, height: null });
  await queue.whenIdle();
  assert.deepEqual(batches[1], [
    { itemId: 'a', x: 1, y: 2, width: 450, height: 240 },
    { itemId: 'b', x: 3, y: 4, contextItemId: 'context', width: null, height: null },
  ]);
});

test('reports busy state around the complete queue', async () => {
  const busyStates = [];
  const queue = createLayoutUpdateQueue({
    async persist() {},
    onBusyChange(value) {
      busyStates.push(value);
    },
  });

  await queue.enqueue({ itemId: 'one', x: 1, y: 2 });

  assert.deepEqual(busyStates, [true, false]);
});

test('persists a group move as one layout batch', async () => {
  const batches = [];
  const queue = createLayoutUpdateQueue({
    async persist(changes) {
      batches.push(changes);
    },
  });

  await queue.enqueueMany([
    { itemId: 'one', x: 10, y: 20 },
    { itemId: 'two', x: 30, y: 40 },
  ]);

  assert.deepEqual(batches, [[
    { itemId: 'one', x: 10, y: 20 },
    { itemId: 'two', x: 30, y: 40 },
  ]]);
});

