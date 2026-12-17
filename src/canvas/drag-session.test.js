import test from 'node:test';
import assert from 'node:assert/strict';
import { createDragSession, translateItems } from './drag-session.js';
import { moveDelta } from './board-geometry.js';

test('movement is absolute from the press and crossing the threshold is irreversible', () => {
  const session = createDragSession({ clientX: 10, clientY: 20, button: 0 });
  assert.equal(session.sample({ clientX: 13, clientY: 24 }).dragging, false);
  assert.equal(session.sample({ clientX: 16, clientY: 20 }).dragging, true);
  assert.deepEqual(session.sample({ clientX: 10, clientY: 20 }), { dx: 0, dy: 0, dragging: true });
});

for (const scale of [0.3, 0.47, 1]) {
  test('group motion at scale ' + scale + ' uses the full final delta once', () => {
    const session = createDragSession({ clientX: 10, clientY: 20, button: 0 });
    const origins = new Map([['a', { x: 10, y: 80 }], ['b', { x: 100, y: 10 }]]);
    session.sample({ clientX: 30, clientY: 20 });
    const delta = session.sample({ clientX: 10 + 100 * scale, clientY: 20 - 100 * scale });
    assert.deepEqual(translateItems(origins, moveDelta(delta, scale)), [
      { itemId: 'a', x: 110, y: -20 },
      { itemId: 'b', x: 200, y: -90 },
    ]);
  });
}

test('mouse button masks are independent of button indices', () => {
  for (const [button, mask] of [[0, 1], [1, 4], [2, 2]]) {
    const drag = createDragSession({ clientX: 0, clientY: 0, button });
    assert.equal(drag.released({ pointerType: 'mouse', buttons: 7 }), false);
    assert.equal(drag.released({ pointerType: 'mouse', buttons: 7 ^ mask }), true);
    assert.equal(drag.released({ pointerType: 'touch', buttons: 0 }), false);
  }
});
