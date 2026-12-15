import test from 'node:test';
import assert from 'node:assert/strict';
import { createConnectionSession } from './connection-session.js';
import { MAX_CONNECTIONS_PER_ITEM } from './connections.js';
import { buildRenderableConnections } from './connection-render-state.js';
import { routeConnection } from './membrane/connection-routing.js';

function setup(committed = []) {
  const writes = [], previews = [], limits = [];
  const session = createConnectionSession({
    canStart: id => id === 'source',
    getTargets: () => committed,
    onStart() {},
    onChange() {},
    onLimit: () => limits.push(true),
    onPreview: hit => previews.push(hit),
    save: value => writes.push(value),
  });
  assert.equal(session.start('source', 'right'), true);
  return { session, writes, previews, limits };
}

test('linking only previews eligible cards, never creates a self-link or a duplicate', () => {
  const { session, writes, previews } = setup(['existing']);
  session.pin();
  for (const id of ['existing', 'source', null]) {
    session.preview({ inside: true, targetId: id });
    session.add(id);
  }
  assert.deepEqual(previews, []);
  assert.deepEqual(writes, []);
  session.preview({ inside: true, targetId: 'new' });
  assert.equal(previews[0].anchor, 'right');
  session.toggle('new');
  assert.equal(previews.at(-1), null);
  session.toggle('existing');
  assert.deepEqual(writes, [
    { sourceItemId: 'source', targetItemId: 'new', connected: true },
    { sourceItemId: 'source', targetItemId: 'existing', connected: false },
  ]);
});

test('the limit still permits removing a target and adding another', () => {
  const { session, writes, limits } = setup(Array.from({ length: MAX_CONNECTIONS_PER_ITEM }, (_, i) => String(i)));
  session.pin();
  session.toggle('extra');
  assert.equal(limits.length, 1);
  assert.equal(writes.length, 0);
  session.toggle('0');
  session.toggle('extra');
  assert.deepEqual(writes.at(-1), { sourceItemId: 'source', targetItemId: 'extra', connected: true });
});

test('closing a pinned session keeps the latest edges but drops the temporary port', () => {
  const { session } = setup();
  session.pin();
  session.add('a');
  const render = () => buildRenderableConnections([], session.renderState);
  assert.equal(render()[0].sourceAnchor, 'right');
  session.close();
  assert.equal(render()[0].targetId, 'a');
  assert.equal(render()[0].sourceAnchor, undefined);
  assert.equal(render()[0].draft, false);
  session.settle();
  assert.equal(session.renderState, null);
});

test('every side starts at its exact port and snaps to the facing side', () => {
  const source = { x: 0, y: 0, width: 120, height: 80 };
  const target = { ...source, x: 600, y: 120 };
  for (const [anchor, x, y] of [['left', 0, 40], ['right', 120, 40], ['top', 60, 0], ['bottom', 60, 80]]) {
    const geometry = routeConnection(source, target, [source, target], anchor);
    assert.deepEqual(geometry.start, { x, y });
    assert.deepEqual(geometry.end, { x: 600, y: 160 });
  }
});

test('while dragging over space the wire ends exactly at the pointer', () => {
  const pointer = { x: 810, y: 120 };
  const path = routeConnection({ x: 0, y: 0, width: 120, height: 80 },
    { ...pointer, width: 0, height: 0 }, [], 'right');
  assert.deepEqual(path.end, pointer);
  assert.ok(path.samples.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
});
