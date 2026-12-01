import assert from 'node:assert/strict';
import test from 'node:test';

import { createCanvasRenderScheduler } from './render-scheduler.js';


test('coalesces item and geometry invalidations into one frame', () => {
  let callback = null;
  const updates = [];
  const scheduler = createCanvasRenderScheduler({
    requestFrame(next) {
      callback = next;
      return 1;
    },
    cancelFrame() {},
    onFlush(update) {
      updates.push(update);
    },
  });

  scheduler.request({ items: ['one'] });
  scheduler.request({
    items: ['two', 'one'],
    rebuildGeometry: true,
    repaintGeometry: true,
  });
  callback();

  assert.equal(updates.length, 1);
  assert.deepEqual([...updates[0].itemIds], ['one', 'two']);
  assert.equal(updates[0].rebuildGeometry, true);
  assert.equal(updates[0].repaintGeometry, true);
});
