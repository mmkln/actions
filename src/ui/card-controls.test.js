import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCardControls } from './card-controls.js';

test('compact mode depends on both screen dimensions, not a zoom threshold', () => {
  assert.equal(resolveCardControls({ width: 500, height: 400 }, .2).compact, false);
  assert.equal(resolveCardControls({ width: 500, height: 112 }, .47).compact, true);
  assert.equal(resolveCardControls({ width: 150, height: 500 }, .3).compact, true);
  assert.equal(resolveCardControls({ width: 240, height: 120 }, .5).compact, false);
});

test('compact frame keeps button hit areas outside the card and clear of each other', () => {
  for (const scale of [.2, .21, .25, .3, .47]) {
    const frame = resolveCardControls({ width: 150, height: 112 }, scale);
    assert.ok(frame.width * scale >= Math.max(60, 150 * scale + 28) - 1e-6);
    assert.ok(frame.height * scale >= Math.max(60, 112 * scale + 28) - 1e-6);
  }
});
