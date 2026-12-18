import assert from 'node:assert/strict';
import test from 'node:test';
import { createLayoutState, layoutPatch } from './layout-state.js';

const item = { id: 'a', x: 10, y: 20, width: 320, height: 200, context_item_id: null };
const move = x => ({ itemId: 'a', x, y: 20 });

test('preview > queued > sending > confirmed, with independent size and context patches', () => {
  const layout = createLayoutState();
  layout.stage([{ ...move(50), width: null, height: null, contextItemId: 'v' }]);
  const [sent] = layout.beginBatch();
  layout.stage([move(65)]);
  layout.setPreview([move(80)]);
  assert.deepEqual(layout.resolve(item), {
    ...item, x: 80, width: null, height: null, context_item_id: 'v',
  });
  assert.equal(item.x, 10);
  layout.finishBatch();
  const confirmed = { ...item, ...layoutPatch(sent) };
  assert.equal(layout.resolve(confirmed).x, 80);
  layout.clearPreview();
  assert.equal(layout.resolve(confirmed).x, 65);
  assert.equal(layout.resolve(confirmed).context_item_id, 'v');
});

test('a concurrent resize and local move merge without overwriting each other', () => {
  const layout = createLayoutState();
  layout.stage([move(60)]);
  layout.beginBatch();
  const resized = { ...item, width: 500, height: 250 };
  assert.deepEqual(layout.reconcile([item], [resized]).conflicts, []);
  assert.deepEqual(layout.resolve(resized), { ...resized, x: 60 });
  assert.deepEqual(layout.beginBatch(), [move(60)]);
});

test('a concurrent move rebases a resize onto the new coordinates', () => {
  const layout = createLayoutState();
  layout.stage([{ ...move(10), width: null, height: null }]);
  layout.beginBatch();
  const moved = { ...item, x: 70 };
  assert.deepEqual(layout.reconcile([item], [moved]).conflicts, []);
  assert.deepEqual(layout.beginBatch(), [{ ...move(70), width: null, height: null }]);
});

test('use saved discards only conflicting fields, not another pending edit', () => {
  const layout = createLayoutState();
  layout.stage([move(40)]);
  layout.beginBatch();
  layout.stage([{ ...move(50), width: 450, height: 200 }]);
  const saved = { ...item, x: 75 };
  const { conflicts } = layout.reconcile([item], [saved]);
  assert.equal(conflicts.length, 1);
  assert.equal(layout.resolve(saved).x, 50);
  layout.useSaved(conflicts);
  assert.deepEqual(layout.beginBatch(), [{ ...move(75), width: 450, height: 200 }]);
});

test('a lost acknowledgement keeps a newer move, even back to the original coordinates', () => {
  const layout = createLayoutState();
  layout.stage([move(40)]);
  layout.beginBatch();
  layout.stage([move(10)]);
  assert.deepEqual(layout.reconcile([item], [{ ...item, x: 40 }]).conflicts, []);
  assert.deepEqual(layout.beginBatch(), [move(10)]);
});

test('never resends deleted cards or assigns a deleted context', () => {
  const layout = createLayoutState();
  layout.stage([{ ...move(45), contextItemId: 'gone' }, { itemId: 'b', x: 3, y: 4 }]);
  layout.beginBatch();
  assert.equal(layout.reconcile([item, { id: 'b' }], [item]).removed, true);
  assert.deepEqual(layout.beginBatch(), [move(45)]);
});
