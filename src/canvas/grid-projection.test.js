import assert from 'node:assert/strict';
import test from 'node:test';

import { projectCanvasGrid } from './grid-projection.js';

test('projects grid geometry through the camera zoom', () => {
  const fullSize = projectCanvasGrid({ x: 0, y: 0, scale: 1 }, 2);
  const halfSize = projectCanvasGrid({ x: 0, y: 0, scale: 0.5 }, 2);

  assert.equal(fullSize.spacing, 30);
  assert.equal(halfSize.spacing, 15);
  assert.equal(fullSize.dotRadius, 0.75);
  assert.equal(fullSize.dotEdge, 1);
  assert.equal(halfSize.dotRadius, 0.25);
  assert.equal(halfSize.dotEdge, 0.5);
});

test('tile centers coincide with world coordinates, even far from the origin', () => {
  for (const step of [15, 30]) {
    const camera = { x: -5.2, y: 7.2, scale: 0.88 };
    const grid = projectCanvasGrid(camera, 2, step);
    for (const [offset, pan] of [[grid.offsetX, camera.x], [grid.offsetY, camera.y]]) {
      const tiles = (1000 * step * camera.scale + pan - offset) / grid.spacing - .5;
      assert.ok(Math.abs(tiles - Math.round(tiles)) < 1e-8);
    }
  }
});

test('keeps every grid dot at least one physical pixel wide', () => {
  const scales = [0.3, 0.4, 0.5, 0.65, 0.8, 1];
  const pixelRatios = [1, 1.25, 1.5, 2, 3];

  for (const scale of scales) {
    for (const pixelRatio of pixelRatios) {
      const grid = projectCanvasGrid({ x: 0, y: 0, scale }, pixelRatio);
      const physicalDiameter = grid.dotRadius * 2 * pixelRatio;

      assert.ok(
        physicalDiameter >= 1,
        `scale=${scale}, pixelRatio=${pixelRatio}`,
      );
      assert.ok(grid.dotEdge > grid.dotRadius);
    }
  }
});
