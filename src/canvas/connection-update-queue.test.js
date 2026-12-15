import assert from 'node:assert/strict';
import test from 'node:test';

import { createConnectionUpdateQueue } from './connection-update-queue.js';

test('serializes writes and coalesces repeated edits of one pair without dropping other targets', async () => {
  const writes = [];
  let releaseFirst;
  const firstWrite = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const queue = createConnectionUpdateQueue({
    async persist(update) {
      writes.push(update);
      if (writes.length === 1) await firstWrite;
      return { revision: writes.length };
    },
    onCommit() {},
  });

  queue.enqueue({ sourceItemId: 'source', targetItemId: 'one', connected: true });
  queue.enqueue({ sourceItemId: 'source', targetItemId: 'two', connected: true });
  queue.enqueue({ sourceItemId: 'source', targetItemId: 'two', connected: false });
  queue.enqueue({ sourceItemId: 'source', targetItemId: 'three', connected: true });
  releaseFirst();
  await queue.whenIdle();

  assert.deepEqual(writes, [
    { sourceItemId: 'source', targetItemId: 'one', connected: true },
    { sourceItemId: 'source', targetItemId: 'two', connected: false },
    { sourceItemId: 'source', targetItemId: 'three', connected: true },
  ]);
});

test('serializes different sources through one canvas revision stream', async () => {
  const writes = [];
  const queue = createConnectionUpdateQueue({
    async persist(update) {
      writes.push(update);
      return { revision: writes.length };
    },
    onCommit() {},
  });

  queue.enqueue({ sourceItemId: 'one', targetItemId: 'target-a', connected: true });
  queue.enqueue({ sourceItemId: 'two', targetItemId: 'target-b', connected: true });
  await queue.whenIdle();

  assert.deepEqual(writes, [
    { sourceItemId: 'one', targetItemId: 'target-a', connected: true },
    { sourceItemId: 'two', targetItemId: 'target-b', connected: true },
  ]);
});

test('reports busy state around all queued writes', async () => {
  const busyStates = [];
  const queue = createConnectionUpdateQueue({
    async persist() {
      return { revision: 1 };
    },
    onCommit() {},
    onBusyChange(busy) {
      busyStates.push(busy);
    },
  });

  await queue.enqueue({ sourceItemId: 'source', targetItemId: 'target', connected: false });

  assert.deepEqual(busyStates, [true, false]);
});

test('clears pending writes after a persistence failure', async () => {
  const writes = [];
  const errors = [];
  let releaseFirst;
  const firstWrite = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const queue = createConnectionUpdateQueue({
    async persist(update) {
      writes.push(update);
      await firstWrite;
      throw new Error('offline');
    },
    onCommit() {},
    onError(error, update) {
      errors.push({ error, update });
    },
  });

  queue.enqueue({ sourceItemId: 'one', targetItemId: 'target-a', connected: true });
  queue.enqueue({ sourceItemId: 'two', targetItemId: 'target-b', connected: true });
  releaseFirst();
  await queue.whenIdle();

  assert.equal(writes.length, 1);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].error.message, 'offline');
  assert.equal(errors[0].update.sourceItemId, 'one');
});
