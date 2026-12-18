import assert from 'node:assert/strict';
import test from 'node:test';
import { menuPosition, normalizeSlots, searchContexts, slotAtPoint, contextTargetBounds } from './model.js';
import { loadSlots, preferenceKey, saveSlots } from './preferences.js';

const contexts = [{ id: 'a', title: 'Контент і комунікація' }, { id: 'b', title: 'Upwork' }];

test('all six radial sectors, centre, outer bounds and gaps are deterministic', () => {
  const center = { x: 400, y: 400 };
  for (let index = 0; index < 6; index += 1) {
    const angle = (index * 60 - 90) * Math.PI / 180;
    assert.equal(slotAtPoint({ x: 400 + Math.cos(angle) * 180, y: 400 + Math.sin(angle) * 180 }, center), index);
  }
  assert.equal(slotAtPoint(center, center), null);
  assert.equal(slotAtPoint({ x: 400, y: 100 }, center), null);
  assert.equal(slotAtPoint({ x: 580, y: 400 }, center), null);
});

test('slots preserve positions after rename, deletion, reordering and duplicates', () => {
  assert.deepEqual(normalizeSlots(['b', 'gone', 'a', 'b'], contexts), ['b', null, 'a', null, null, null]);
  assert.deepEqual(normalizeSlots(['b', null, 'a'], [...contexts].reverse()), ['b', null, 'a', null, null, null]);
});

test('local search finds all contexts case-insensitively with multiple words', () => {
  assert.deepEqual(searchContexts(contexts, '  КОМУНІКАЦІЯ контент ').map(({ id }) => id), ['a']);
  assert.deepEqual(searchContexts(contexts, 'UPW').map(({ id }) => id), ['b']);
  assert.deepEqual(searchContexts(contexts, 'missing'), []);
});

test('menu clamps to screen edges and falls back to a compact list', () => {
  assert.deepEqual(menuPosition({ x: 2, y: 2 }, { width: 1200, height: 900 }).center, { x: 276, y: 276 });
  const right = menuPosition({ x: 1199, y: 899 }, { width: 1200, height: 900 });
  assert.ok(right.center.x + 260 <= 1184);
  assert.ok(right.center.y + 260 <= 840);
  assert.equal(menuPosition({ x: 0, y: 0 }, { width: 390, height: 844 }).compact, true);
});

test('preferences are scoped, validated and safe when storage is unavailable', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  const context = { accountId: 'user', canvasId: 'board' };
  const slots = ['a', null, 'b', null, null, null];
  assert.equal(loadSlots(storage, context), null);
  assert.equal(saveSlots(storage, context, slots), true);
  assert.deepEqual(loadSlots(storage, context), slots);
  assert.equal(loadSlots(storage, { ...context, canvasId: 'other' }), null);
  assert.equal(loadSlots(storage, { ...context, accountId: 'other' }), null);
  values.set(preferenceKey(context), '{bad');
  assert.equal(loadSlots(storage, context), null);
  const throwing = { getItem() { throw Error(); }, setItem() { throw Error(); } };
  assert.equal(loadSlots(throwing, context), null);
  assert.equal(saveSlots(throwing, context, slots), false);
});

test('pinned items migrate once for the same account and canvas, including empty slots', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const scope = { accountId: 'owner:1', canvasId: 'board/2' };
  const oldKey = 'actions:vector-navigator:v1:owner%3A1:board%2F2';
  const slots = [null, 'b', null, 'a', null, null];
  values.set(oldKey, JSON.stringify({ version: 1, slots: ['invalid'] }));
  assert.equal(loadSlots(storage, scope), null);
  assert.equal(values.has(preferenceKey(scope)), false);
  values.set(oldKey, JSON.stringify({ version: 1, slots }));
  assert.equal(loadSlots(storage, { ...scope, accountId: 'other' }), null);
  assert.deepEqual(loadSlots(storage, scope), slots);
  assert.equal(values.get(preferenceKey(scope)), values.get(oldKey));
  saveSlots(storage, scope, Array(6).fill(null));
  assert.deepEqual(loadSlots(storage, scope), Array(6).fill(null));
});

test('targets all islands when they fit exactly at 20% zoom', () => {
  const islands = [
    { bounds: { minX: 0, minY: 0, maxX: 200, maxY: 100 }, memberIds: ['a'] },
    { bounds: { minX: 3800, minY: 0, maxX: 4000, maxY: 100 }, memberIds: ['b'] },
  ];
  assert.deepEqual(contextTargetBounds({ islands }, { width: 992, height: 800 }),
    { x: 0, y: 0, width: 4000, height: 100 });
});

test('targets include labels, handle empty contexts and select a stable primary island when dispersed', () => {
  const island = { bounds: { minX: 0, minY: 0, maxX: 200, maxY: 100 }, memberIds: ['a'], label: { x: 0, y: -30, width: 100, height: 20 } };
  assert.deepEqual(contextTargetBounds({ isEmpty: true, islands: [island] }, { width: 1000, height: 800 }), { x: -12, y: -40, width: 212, height: 140 });
  const distant = { bounds: { minX: 20000, minY: 0, maxX: 20200, maxY: 100 }, memberIds: ['b', 'c'] };
  const target = { x: 20000, y: 0, width: 200, height: 100 };
  assert.deepEqual(contextTargetBounds({ islands: [island, distant] }, { width: 1000, height: 800 }), target);
  assert.deepEqual(contextTargetBounds({ islands: [distant, island] }, { width: 1000, height: 800 }), target);
  assert.equal(contextTargetBounds(null, {}), null);
});
