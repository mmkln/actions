import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createCanvasViewportController,
  fitCameraToBounds,
  MAXIMUM_CANVAS_SCALE,
  MINIMUM_CANVAS_SCALE,
  normalizeCanvasCamera,
} from './viewport-controller.js';


test('normalizes camera input to the Actions zoom range', () => {
  assert.deepEqual(normalizeCanvasCamera({ x: 12, y: -8, scale: 4 }), {
    x: 12,
    y: -8,
    scale: MAXIMUM_CANVAS_SCALE,
  });
  assert.deepEqual(normalizeCanvasCamera({ scale: 0.01 }), {
    x: 0,
    y: 0,
    scale: MINIMUM_CANVAS_SCALE,
  });
});

test('wheel zoom and Fit both stop at 20%', () => {
  const viewport = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }) };
  const controller = createCanvasViewportController({ viewport, world: { style: {} } });
  controller.zoomByWheel(2000, { x: 500, y: 400 });
  assert.equal(controller.getCamera().scale, 0.2);
  controller.reset();
  controller.fitBounds({ x: 0, y: 0, width: 5000, height: 4000 });
  assert.equal(controller.getCamera().scale, 0.2);
});

test('fits world bounds inside the viewport with screen-space padding', () => {
  assert.deepEqual(
    fitCameraToBounds(
      { x: 0, y: 0, width: 2000, height: 1000 },
      { width: 1000, height: 800 },
      { padding: 100 },
    ),
    { x: 100, y: 200, scale: 0.4 },
  );
});

for (const operation of ['fit', 'restore', 'pan', 'center']) {
  test(`camera ${operation} cancels pending zoom animation before it can overwrite navigation`, () => {
    const frames = new Map();
    let id = 0;
    const viewport = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }) };
    const controller = createCanvasViewportController({
      viewport, world: { style: {} },
      requestFrame(callback) { frames.set(++id, callback); return id; },
      cancelFrame: (frame) => frames.delete(frame),
    });
    controller.animateScale(.5);
    assert.equal(frames.size, 1);
    if (operation === 'fit') controller.fitBounds({ x: 2000, y: 2000, width: 300, height: 200 });
    if (operation === 'restore') controller.reset({ x: 10, y: 20, scale: .8 });
    if (operation === 'pan') controller.panBy(20, 10);
    if (operation === 'center') controller.centerAtWorldPoint({ x: 1000, y: 500 });
    assert.equal(frames.size, 0);
    const settled = controller.getCamera();
    [...frames.values()].forEach((callback) => callback(performance.now() + 200));
    assert.deepEqual(controller.getCamera(), settled);
  });
}
