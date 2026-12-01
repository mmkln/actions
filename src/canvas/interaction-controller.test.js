import assert from 'node:assert/strict';
import test from 'node:test';

import { createCanvasInteractionController } from './interaction-controller.js';

function createEventSurface() {
  const listeners = new Map();
  const classes = new Set();
  return {
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    addEventListener(type, listener) {
      const current = listeners.get(type) ?? [];
      current.push(listener);
      listeners.set(type, current);
    },
    removeEventListener(type, listener) {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((candidate) => candidate !== listener),
      );
    },
    emit(type, event) {
      (listeners.get(type) ?? []).forEach((listener) => listener(event));
    },
  };
}

function pointerEvent({
  pointerId = 1,
  button = 0,
  clientX = 0,
  clientY = 0,
  pointerType = 'mouse',
  target = null,
  timeStamp = 0,
  shiftKey = false,
  ctrlKey = false,
  metaKey = false,
} = {}) {
  return {
    pointerId,
    button,
    clientX,
    clientY,
    pointerType,
    target,
    timeStamp,
    shiftKey,
    ctrlKey,
    metaKey,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
  };
}

function backgroundTarget() {
  return { closest: () => null };
}

function cardTarget(itemId) {
  const card = { dataset: { itemId } };
  return {
    closest(selector) {
      return selector === '.canvas-card-position' ? card : null;
    },
  };
}

function createHarness(overrides = {}) {
  const viewport = createEventSurface();
  const eventTarget = createEventSurface();
  const positions = new Map([
    ['card-1', { x: 100, y: 200 }],
    ['vector-1', { x: 20, y: 30 }],
  ]);
  const calls = {
    applied: [],
    clicks: [],
    dragStarted: [],
    drops: [],
    pans: [],
    panCommits: 0,
  };
  const options = {
    viewport,
    eventTarget,
    clientToWorld: ({ x, y }) => ({ x, y }),
    hitTestVector: () => null,
    getCardDragDescriptor: (itemId) => ({
      kind: 'card',
      primaryItemId: itemId,
      clickItemId: itemId,
      movingIds: [itemId],
    }),
    getVectorDragDescriptor: (hit) => ({
      kind: 'vector',
      vectorItemId: hit.vectorItemId,
      clickItemId: hit.vectorItemId,
      movingIds: hit.islandMemberIds,
    }),
    getItemPosition: (itemId) => positions.get(itemId),
    applyItemPositions(nextPositions) {
      calls.applied.push(nextPositions);
      nextPositions.forEach(({ itemId, x, y }) => {
        positions.set(itemId, { x, y });
      });
    },
    onItemDragStart: (descriptor) => calls.dragStarted.push(descriptor),
    onItemDrop: (descriptor, changes) => calls.drops.push({ descriptor, changes }),
    onItemClick: (itemId, timestamp) => calls.clicks.push({ itemId, timestamp }),
    onPanBy: (dx, dy) => calls.pans.push({ dx, dy }),
    onPanCommit: () => { calls.panCommits += 1; },
    onMarqueeStart: () => ({}),
    onMarqueeMove: () => {},
    onMarqueeFinish: () => {},
    onSelectionToggle: () => {},
    onWheelZoom: () => {},
    ...overrides,
  };
  const controller = createCanvasInteractionController(options);
  return { viewport, eventTarget, positions, calls, controller };
}

test('routes card dragging through one six-pixel interaction threshold', () => {
  const harness = createHarness();
  harness.viewport.emit('pointerdown', pointerEvent({
    clientX: 10,
    clientY: 20,
    target: cardTarget('card-1'),
  }));
  harness.eventTarget.emit('pointermove', pointerEvent({
    clientX: 15,
    clientY: 20,
    target: backgroundTarget(),
  }));
  assert.equal(harness.calls.applied.length, 0);

  harness.eventTarget.emit('pointermove', pointerEvent({
    clientX: 17,
    clientY: 24,
    target: backgroundTarget(),
  }));
  assert.equal(harness.calls.dragStarted.length, 1);
  assert.deepEqual(harness.positions.get('card-1'), { x: 107, y: 204 });

  harness.eventTarget.emit('pointerup', pointerEvent({
    clientX: 17,
    clientY: 24,
    target: backgroundTarget(),
  }));
  assert.deepEqual(harness.calls.drops[0].changes, [{
    itemId: 'card-1',
    x: 107,
    y: 204,
  }]);
});

test('routes a vector geometry hit into the same item drag pipeline', () => {
  const harness = createHarness({
    hitTestVector: () => ({
      vectorItemId: 'vector-1',
      islandMemberIds: ['vector-1'],
    }),
  });
  harness.viewport.emit('pointerdown', pointerEvent({
    clientX: 30,
    clientY: 40,
    target: backgroundTarget(),
  }));
  harness.eventTarget.emit('pointermove', pointerEvent({
    clientX: 40,
    clientY: 45,
    target: backgroundTarget(),
  }));
  harness.eventTarget.emit('pointerup', pointerEvent({
    clientX: 40,
    clientY: 45,
    target: backgroundTarget(),
  }));

  assert.equal(harness.calls.dragStarted[0].kind, 'vector');
  assert.deepEqual(harness.positions.get('vector-1'), { x: 30, y: 35 });
  assert.equal(harness.calls.drops.length, 1);
});

test('routes a vector click to the shared item editor flow', () => {
  const harness = createHarness({
    hitTestVector: () => ({
      vectorItemId: 'vector-1',
      islandMemberIds: ['vector-1'],
    }),
  });
  harness.viewport.emit('pointerdown', pointerEvent({
    clientX: 30,
    clientY: 40,
    target: backgroundTarget(),
    timeStamp: 100,
  }));
  harness.eventTarget.emit('pointerup', pointerEvent({
    clientX: 30,
    clientY: 40,
    target: backgroundTarget(),
    timeStamp: 140,
  }));

  assert.deepEqual(harness.calls.clicks, [{
    itemId: 'vector-1',
    timestamp: 140,
  }]);
  assert.equal(harness.calls.dragStarted.length, 0);
});

test('routes background dragging to camera pan and commits once', () => {
  const harness = createHarness();
  harness.viewport.emit('pointerdown', pointerEvent({
    clientX: 10,
    clientY: 20,
    target: backgroundTarget(),
  }));
  assert.equal(harness.viewport.classList.contains('is-panning'), true);

  harness.eventTarget.emit('pointermove', pointerEvent({
    clientX: 16,
    clientY: 29,
    target: backgroundTarget(),
  }));
  harness.eventTarget.emit('pointerup', pointerEvent({
    clientX: 16,
    clientY: 29,
    target: backgroundTarget(),
  }));

  assert.deepEqual(harness.calls.pans, [{ dx: 6, dy: 9 }]);
  assert.equal(harness.calls.panCommits, 1);
  assert.equal(harness.viewport.classList.contains('is-panning'), false);
});
