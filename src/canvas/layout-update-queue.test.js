import assert from 'node:assert/strict';
import test from 'node:test';

import { createLayoutUpdateQueue } from './layout-update-queue.js';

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

test('pending moves preserve size, resets and vector changes in either order', async () => {
  const batches = [];
  const queue = createLayoutUpdateQueue({ persist: async changes => batches.push(changes) });
  queue.enqueue({ itemId: 'busy', x: 0, y: 0 });
  queue.enqueue({ itemId: 'a', x: 0, y: 0, width: 450, height: 240 });
  queue.enqueue({ itemId: 'a', x: 1, y: 2 });
  queue.enqueue({ itemId: 'b', x: 3, y: 4, vectorItemId: 'vector' });
  queue.enqueue({ itemId: 'b', x: 3, y: 4, width: null, height: null });
  await queue.whenIdle();
  assert.deepEqual(batches[1], [
    { itemId: 'a', x: 1, y: 2, width: 450, height: 240 },
    { itemId: 'b', x: 3, y: 4, vectorItemId: 'vector', width: null, height: null },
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

