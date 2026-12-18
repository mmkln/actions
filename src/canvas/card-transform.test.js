import test from 'node:test';
import assert from 'node:assert/strict';
import { moveOrigin } from './board-geometry.js';
import { resetCardSize, resizeChanged, resolveMove, resolveResize } from './card-transform.js';

const rect = { x: 100, y: 110, width: 362, height: 278 };
const origin = { itemId: 'a', rect, anchor: 'top_left', symmetric: true };

test('resize snaps both dimensions and a legacy center; bypass is reversible', () => {
  const delta = { x: 42, y: 26 };
  const snap = () => resolveResize(origin, delta, { snap: true });
  const first = snap();
  assert.deepEqual(first, {
    itemId: 'a', x: 285, y: 255, positionAnchor: 'center', width: 450, height: 330,
  });
  assert.deepEqual(resolveResize(origin, delta, { snap: false }), {
    itemId: 'a', x: 58, y: 84, width: 446, height: 330,
  });
  assert.deepEqual(snap(), first);
});

test('an off-grid center can change without a size change; keyboard uses one whole step', () => {
  const current = { ...origin, anchor: 'center', rect: { ...rect, width: 360, height: 270 } };
  const change = resolveResize(current, { x: 6, y: 0 }, { snap: true });
  assert.equal(change.width, current.rect.width);
  assert.ok(resizeChanged(current, change));
  assert.deepEqual(resolveResize(current, { x: 30, y: 0 }, { snap: true, keyboard: true }),
    { ...change, width: 390 });
  const off = resolveResize(current, { x: 0, y: 0 }, { snap: false });
  assert.equal(resizeChanged(current, off), false);
  assert.deepEqual(resetCardSize({ id: 'a', x: 280, y: 245, position_anchor: 'center' }),
    { ...off, width: null, height: null });
});

test('only an effective single-card snap upgrades the anchor; groups keep their offsets', () => {
  const origins = new Map([['a', moveOrigin(rect, rect)]]);
  const move = snap => resolveMove(origins, { primaryItemId: 'a' }, { dx: 47, dy: -47 }, .47, snap);
  assert.deepEqual(move(true), [{ itemId: 'a', positionAnchor: 'center', x: 375, y: 150 }]);
  assert.deepEqual(move(false), [{ itemId: 'a', x: 200, y: 10 }]);
  origins.set('b', { x: -120, y: 150, positionAnchor: 'center' });
  assert.deepEqual(move(true), [
    { itemId: 'a', x: 194, y: 11 },
    { itemId: 'b', x: -26, y: 51, positionAnchor: 'center' },
  ]);
});
