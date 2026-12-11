import assert from 'node:assert/strict';
import test from 'node:test';
import { isNavigationArrow, keyboardPanDirection, normalizeWheelInput } from './navigation-input.js';

const metrics = { width: 800, height: 600, lineHeight: 20 };
const wheel = (overrides = {}) => ({
  deltaMode: 0, deltaX: 10, deltaY: 20, clientX: 50, clientY: 60, ...overrides,
});

for (const [mode, dx, dy] of [[0, -10, -20], [1, -200, -400], [2, -8000, -12000]]) {
  test(`wheel mode ${mode} normalizes both axes into screen-pixel pan`, () => {
    assert.deepEqual(normalizeWheelInput(wheel({ deltaMode: mode }), metrics), { type: 'pan', dx, dy });
  });
}

test('horizontal/negative deltas and fractional precision are preserved', () => {
  assert.deepEqual(normalizeWheelInput(wheel({ deltaX: -0.5, deltaY: 0 }), metrics), {
    type: 'pan', dx: 0.5, dy: 0,
  });
});

for (const modifier of ['ctrlKey', 'metaKey']) {
  test(`${modifier} zooms around the cursor, including line-mode wheel input`, () => {
    assert.deepEqual(normalizeWheelInput(wheel({ [modifier]: true, deltaMode: 1 }), metrics), {
      type: 'zoom', delta: 400, point: { x: 50, y: 60 },
    });
  });
}

test('zero, reserved and malformed inputs are ignored', () => {
  for (const overrides of [
    { deltaX: 0, deltaY: 0 }, { deltaMode: 3 }, { deltaX: NaN },
    { deltaY: Infinity }, { altKey: true }, { ctrlKey: true, deltaY: 0 },
    { metaKey: true, clientX: NaN },
  ]) assert.equal(normalizeWheelInput(wheel(overrides), metrics), null);
});

test('arrow directions move the view, normalize diagonals, and cancel opposite keys', () => {
  assert.equal(isNavigationArrow('ArrowRight'), true);
  assert.equal(isNavigationArrow('toString'), false);
  assert.deepEqual(keyboardPanDirection(['ArrowRight']), { x: -1, y: 0 });
  assert.deepEqual(keyboardPanDirection(['ArrowLeft', 'ArrowRight']), { x: 0, y: 0 });
  const diagonal = keyboardPanDirection(['ArrowUp', 'ArrowRight']);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-10);
  assert.ok(diagonal.x < 0 && diagonal.y > 0);
});
