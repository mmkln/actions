import assert from 'node:assert/strict';
import test from 'node:test';

import { createCanvasInteractionController } from './interaction-controller.js';
import { createCanvasSelection, selectCardsInRectangle } from './selection.js';

test('active input includes pending pointer, Space, arrows and wheel commits without resetting them', () => {
  const h = createHarness();
  assert.equal(h.controller.hasActiveInput(), false);
  h.viewport.emit('pointerdown', pointerEvent({ button: 2, target: h.viewport }));
  assert.equal(h.controller.hasActiveInput(), true);
  h.eventTarget.emit('pointerup', pointerEvent({ button: 2, target: h.viewport }));
  assert.equal(h.controller.hasActiveInput(), false);
  const key = (key, code = key) => ({ key, code, preventDefault() {} });
  h.controller.handleKeyDown(key(' ', 'Space'));
  assert.equal(h.controller.hasActiveInput(), true);
  h.controller.handleKeyUp(key(' ', 'Space'));
  h.controller.handleKeyDown(key('ArrowRight'));
  assert.equal(h.controller.hasActiveInput(), true);
  h.controller.handleKeyUp(key('ArrowRight'));
  assert.equal(h.controller.hasActiveInput(), false);
  h.viewport.emit('wheel', { deltaX: 0, deltaY: 10, deltaMode: 0, target: h.viewport, preventDefault() {} });
  assert.equal(h.controller.hasActiveInput(), true);
  h.clock.advance(151);
  assert.equal(h.controller.hasActiveInput(), false);
  h.controller.destroy();
});

function createEventSurface() {
  const listeners = new Map();
  const classes = new Set();
  const captures = new Set();
  const children = new Set();
  return {
    appendChild(target) { children.add(target); return target; },
    contains(target) { return target === this || children.has(target); },
    getBoundingClientRect: () => ({ width: 800, height: 600 }),
    setPointerCapture(id) { captures.add(id); },
    hasPointerCapture(id) { return captures.has(id); },
    releasePointerCapture(id) { captures.delete(id); },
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
  buttons,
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
    buttons,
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
  const documentTarget = createEventSurface();
  documentTarget.hidden = false;
  let time = 0;
  let nextId = 0;
  const frames = new Map();
  const timers = new Map();
  const clock = {
    advance(ms) {
      time += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= time) { timers.delete(id); timer.callback(); }
      }
    },
    frame(ms = 16) {
      this.advance(ms);
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback(time));
    },
    pending: () => ({ frames: frames.size, timers: timers.size }),
  };
  const positions = new Map([
    ['card-1', { x: 100, y: 200 }],
    ['card-2', { x: 300, y: 200 }],
    ['context-1', { x: 20, y: 30 }],
  ]);
  const calls = {
    applied: [],
    clicks: [],
    dragStarted: [],
    drops: [],
    pans: [],
    panCommits: 0,
    panCancels: [],
    finishes: [],
    resets: 0,
    marquees: [],
    zooms: [],
  };
  let selection = createCanvasSelection();
  let camera = { x: 0, y: 0, scale: 1 };
  const select = (next) => { selection = next; };
  const options = {
    viewport,
    eventTarget,
    documentTarget,
    hasNavigationFocus: () => true,
    now: () => time,
    requestFrame: (callback) => { frames.set(++nextId, callback); return nextId; },
    cancelFrame: (id) => frames.delete(id),
    setTimer: (callback, delay) => { timers.set(++nextId, { callback, at: time + delay }); return nextId; },
    clearTimer: (id) => timers.delete(id),
    clientToWorld: ({ x, y }) => ({ x, y }),
    hitTestContextHandle: () => null,
    getSelection: () => selection,
    onSelectionChange: select,
    getSelectableIds: () => ['card-1', 'card-2'],
    getCardDragDescriptor: (itemId) => ({
      kind: 'card',
      primaryItemId: itemId,
      clickItemId: itemId,
      movingIds: [...selection.selectedIds],
    }),
    getContextDragDescriptor: (hit, { shiftKey }) => ({
      kind: 'context',
      contextItemId: hit.contextItemId,
      clickItemId: hit.contextItemId,
      movingIds: shiftKey ? hit.allMemberIds : hit.islandMemberIds,
    }),
    getItemPosition: (itemId) => positions.get(itemId),
    onItemCancel(_, origins) {
      origins.forEach((position, id) => positions.set(id, position));
    },
    previewItemPositions(nextPositions) {
      calls.applied.push(nextPositions);
      nextPositions.forEach(({ itemId, x, y }) => {
        positions.set(itemId, { x, y });
      });
    },
    onItemDragStart: (descriptor) => calls.dragStarted.push(descriptor),
    onItemDrop: (descriptor, changes) => calls.drops.push({ descriptor, changes }),
    onItemClick: (itemId, timestamp) => calls.clicks.push({ itemId, timestamp }),
    onItemFinish: (descriptor, result) => calls.finishes.push({ descriptor, ...result }),
    onInteractionReset: () => { calls.resets += 1; },
    getCamera: () => ({ ...camera }),
    onPanPreview(next) {
      calls.pans.push({ dx: next.x - camera.x, dy: next.y - camera.y });
      camera = next;
    },
    onPanBy(dx, dy) {
      calls.pans.push({ dx, dy });
      camera.x += dx;
      camera.y += dy;
    },
    onCameraCommit: () => { calls.panCommits += 1; },
    onPanCancel(previous) {
      calls.panCancels.push(previous);
      camera = previous;
    },
    onMarqueeStart({ additive }) {
      const previous = selection;
      const base = additive ? [...selection.selectedIds] : [];
      select(createCanvasSelection(base));
      return { previous, base };
    },
    onMarqueeMove(rectangle, { base }) {
      calls.marquees.push(rectangle);
      const cards = ['card-1', 'card-2'].map((id) => ({
        id, ...positions.get(id), width: 80, height: 40,
      }));
      select(createCanvasSelection([...base, ...selectCardsInRectangle(cards, rectangle)]));
    },
    onMarqueeFinish({ previous }, { cancelled }) {
      if (cancelled) select(previous);
    },
    onWheelZoom: (...args) => calls.zooms.push(args),
    ...overrides,
  };
  const controller = createCanvasInteractionController(options);
  return {
    viewport, eventTarget, documentTarget, clock, positions, calls, controller,
    selected: () => [...selection.selectedIds],
    select: (ids) => select(createCanvasSelection(ids)),
    camera: () => camera,
  };
}

test('resize uses world deltas, rolls back pointercancel and commits only the final sample', () => {
  const calls = [];
  const h = createHarness({
    clientToWorld: ({ x, y }) => ({ x: x / 2 - 100, y: y / 2 + 30 }),
    resize: {
      describe: itemId => ({ itemId, rect: { x: 100, y: 200, width: 320, height: 180 } }),
      preview: (...args) => calls.push(['preview', ...args]),
      cancel: id => calls.push(['cancel', id]),
      commit: (...args) => calls.push(['commit', ...args]),
    },
  });
  const target = {
    closest(selector) {
      return selector === '[data-resize-handle]' ? this : cardTarget('card-1').closest(selector);
    },
  };
  const start = () => h.viewport.emit('pointerdown', pointerEvent({ target, clientX: 20, clientY: 40 }));
  start();
  h.eventTarget.emit('pointermove', pointerEvent({ clientX: 22, clientY: 41 }));
  h.eventTarget.emit('pointermove', pointerEvent({ clientX: 60, clientY: 20 }));
  h.eventTarget.emit('pointercancel', pointerEvent());
  h.eventTarget.emit('pointerup', pointerEvent());
  assert.equal(h.viewport.hasPointerCapture(1), false);
  start();
  h.eventTarget.emit('pointermove', pointerEvent({ clientX: 80, clientY: 80 }));
  h.eventTarget.emit('pointerup', pointerEvent({ clientX: 90, clientY: 96 }));
  assert.deepEqual(calls, [
    ['preview', 'card-1', { itemId: 'card-1', x: 100, y: 200, width: 340, height: 170 }, false],
    ['cancel', 'card-1'],
    ['preview', 'card-1', { itemId: 'card-1', x: 100, y: 200, width: 350, height: 200 }, false],
    ['commit', 'card-1', { itemId: 'card-1', x: 100, y: 200, width: 355, height: 208 }],
  ]);
  assert.deepEqual(h.calls.drops, []);
  assert.deepEqual(h.calls.clicks, []);
  h.controller.destroy();
});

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

test('routes a context geometry hit into the same item drag pipeline', () => {
  const harness = createHarness({
    hitTestContextHandle: () => ({
      contextItemId: 'context-1',
      islandMemberIds: ['context-1'],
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

  assert.equal(harness.calls.dragStarted[0].kind, 'context');
  assert.deepEqual(harness.positions.get('context-1'), { x: 30, y: 35 });
  assert.equal(harness.calls.drops.length, 1);
});

test('routes a context click to the shared item editor flow', () => {
  const harness = createHarness({
    hitTestContextHandle: () => ({
      contextItemId: 'context-1',
      islandMemberIds: ['context-1'],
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
    itemId: 'context-1',
    timestamp: 140,
  }]);
  assert.equal(harness.calls.dragStarted.length, 0);
});

test('routes background dragging to camera pan and commits once', () => {
  const harness = createHarness({ canSelect: () => false });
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

function pointer(h, type, options = {}) {
  const event = pointerEvent({
    target: backgroundTarget(),
    ...(type === 'pointerup' && h.lastPoint),
    ...options,
  });
  h.lastPoint = { clientX: event.clientX, clientY: event.clientY };
  if (type === 'pointerdown') {
    h.viewport.appendChild(event.target);
    h.eventTarget.emit(type, event);
  }
  (type === 'pointerdown' ? h.viewport : h.eventTarget).emit(type, event);
  return event;
}

function contextMenu(h, options = {}) {
  const event = pointerEvent({ button: 2, target: h.viewport, ...options });
  h.eventTarget.emit('contextmenu', event);
  return event;
}

function click(h, id, options = {}) {
  const target = id ? cardTarget(id) : backgroundTarget();
  pointer(h, 'pointerdown', { target, ...options });
  pointer(h, 'pointerup', { target, ...options });
}

function key(h, code, options = {}) {
  const event = {
    ...pointerEvent(), code, key: code === 'Space' ? ' ' : code, ...options,
  };
  h.controller.handleKeyDown(event);
  return event;
}

test('left click replaces selection; Shift click toggles without opening an editor', () => {
  const h = createHarness();
  click(h, 'card-1');
  assert.deepEqual(h.selected(), ['card-1']);
  click(h, 'card-2', { shiftKey: true });
  assert.deepEqual(h.selected(), ['card-1', 'card-2']);
  click(h, 'card-1', { shiftKey: true });
  assert.deepEqual(h.selected(), ['card-2']);
  assert.equal(h.calls.clicks.length, 1);
  assert.equal(h.calls.resets, 2);
  click(h, 'card-1');
  assert.deepEqual(h.selected(), ['card-1']);
});

test('click on selected card collapses the group only on release', () => {
  const h = createHarness();
  h.select(['card-1', 'card-2']);
  pointer(h, 'pointerdown', { target: cardTarget('card-1') });
  assert.deepEqual(h.selected(), ['card-1', 'card-2']);
  pointer(h, 'pointerup');
  assert.deepEqual(h.selected(), ['card-1']);
});

test('dragging a selected card preserves and translates the group', () => {
  const h = createHarness();
  h.select(['card-1', 'card-2']);
  pointer(h, 'pointerdown', { target: cardTarget('card-1') });
  pointer(h, 'pointermove', { clientX: 20, clientY: 10 });
  pointer(h, 'pointerup');
  assert.deepEqual(h.selected(), ['card-1', 'card-2']);
  assert.deepEqual(h.calls.drops[0].changes, [
    { itemId: 'card-1', x: 120, y: 210 },
    { itemId: 'card-2', x: 320, y: 210 },
  ]);
  assert.equal(h.calls.clicks.length, 0);
});

for (const additive of [false, true]) {
  test(`unselected card drag resolves group after selection (Shift: ${additive})`, () => {
    const h = createHarness();
    h.select(['card-2']);
    pointer(h, 'pointerdown', { target: cardTarget('card-1'), shiftKey: additive });
    pointer(h, 'pointermove', { clientX: 10 });
    assert.deepEqual(h.selected(), additive ? ['card-2', 'card-1'] : ['card-1']);
    assert.deepEqual(h.positions.get('card-2'), { x: additive ? 310 : 300, y: 200 });
  });
}

test('background click clears selection, while Shift click and right drag preserve it', () => {
  const h = createHarness();
  h.select(['card-1']);
  click(h, null, { shiftKey: true });
  click(h, 'card-2', { button: 2 });
  pointer(h, 'pointerdown', { button: 2 });
  pointer(h, 'pointermove', { clientX: 200, clientY: 300 });
  pointer(h, 'pointerup', { button: 2 });
  assert.deepEqual(h.selected(), ['card-1']);
  assert.equal(h.calls.marquees.length, 0);
  assert.deepEqual(h.camera(), { x: 200, y: 300, scale: 1 });
  click(h);
  assert.deepEqual(h.selected(), []);
});

test('a background touch clears selection only on release, without panning for finger jitter', () => {
  const h = createHarness();
  h.select(['card-1', 'card-2']);
  pointer(h, 'pointerdown', { pointerType: 'touch' });
  pointer(h, 'pointermove', { pointerType: 'touch', clientX: 3, clientY: 2 });
  assert.deepEqual(h.selected(), ['card-1', 'card-2']);
  pointer(h, 'pointerup', { pointerType: 'touch' });
  assert.deepEqual(h.selected(), []);
  assert.deepEqual(h.calls.pans, []);
  assert.equal(h.calls.panCommits, 0);
});

test('cancelled taps and touch pans returning to the origin never clear selection', () => {
  const h = createHarness();
  h.select(['card-1']);
  const touch = { pointerType: 'touch' };
  pointer(h, 'pointerdown', touch);
  pointer(h, 'pointercancel', touch);
  assert.deepEqual(h.selected(), ['card-1']);
  assert.equal(h.calls.panCommits, 0);
  pointer(h, 'pointerdown', touch);
  pointer(h, 'pointermove', { ...touch, clientX: 20 });
  pointer(h, 'pointerup', { ...touch, clientX: 0 });
  assert.deepEqual(h.selected(), ['card-1']);
  assert.equal(h.calls.panCommits, 1);
});

test('marquee starts at six screen pixels and selects intersecting cards, not the camera', () => {
  const h = createHarness();
  pointer(h, 'pointerdown');
  pointer(h, 'pointermove', { clientX: 5 });
  assert.equal(h.calls.marquees.length, 0);
  pointer(h, 'pointermove', { clientX: 6 });
  assert.equal(h.calls.marquees.length, 1);
  pointer(h, 'pointermove', { clientX: 150, clientY: 220 });
  assert.deepEqual(h.selected(), ['card-1']);
  pointer(h, 'pointerup');
  assert.deepEqual(h.selected(), ['card-1']);
  assert.equal(h.calls.pans.length, 0);
});

test('Shift marquee unions initial selection with current hits, not all previous hits', () => {
  const h = createHarness();
  h.select(['card-2']);
  pointer(h, 'pointerdown', { shiftKey: true });
  pointer(h, 'pointermove', { clientX: 150, clientY: 220 });
  assert.deepEqual(h.selected(), ['card-2', 'card-1']);
  pointer(h, 'pointermove', { clientX: 50, clientY: 50 });
  assert.deepEqual(h.selected(), ['card-2']);
});

test('marquee and group drag use world coordinates while threshold stays in screen pixels', () => {
  const h = createHarness({ getCamera: () => ({ scale: .5 }), clientToWorld: ({ x, y }) => ({ x: (x - 20) / 0.5, y: (y - 10) / 0.5 }) });
  pointer(h, 'pointerdown', { clientX: 20, clientY: 10 });
  pointer(h, 'pointermove', { clientX: 95, clientY: 120 });
  assert.deepEqual(h.selected(), ['card-1']);
  pointer(h, 'pointerup');
  pointer(h, 'pointerdown', { target: cardTarget('card-1') });
  pointer(h, 'pointermove', { clientX: 5 });
  assert.equal(h.calls.applied.length, 0);
  pointer(h, 'pointermove', { clientX: 6, clientY: 10 });
  assert.deepEqual(h.positions.get('card-1'), { x: 112, y: 220 });
});

for (const cancel of ['escape', 'pointercancel', 'blur', 'reset', 'destroy']) {
  test(`${cancel} restores drag origins and selection without persisting or resurrecting the gesture`, () => {
    const h = createHarness();
    h.select(['card-2']);
    pointer(h, 'pointerdown', { target: cardTarget('card-1') });
    pointer(h, 'pointermove', { clientX: 20 });
    if (cancel === 'escape') key(h, 'Escape');
    else if (cancel === 'blur') h.eventTarget.emit(cancel, {});
    else if (cancel === 'reset' || cancel === 'destroy') h.controller[cancel]();
    else pointer(h, cancel);
    assert.deepEqual(h.positions.get('card-1'), { x: 100, y: 200 });
    assert.deepEqual(h.selected(), ['card-2']);
    pointer(h, 'pointermove', { clientX: 50 });
    pointer(h, 'pointerup');
    assert.equal(h.calls.drops.length, 0);
    assert.equal(h.calls.finishes.length, 1);
    assert.equal(h.calls.finishes[0].cancelled, true);
    assert.equal(h.viewport.hasPointerCapture(1), false);
  });
}

for (const button of [0, 2]) {
  const subject = button ? 'camera' : 'card';
  const down = { button, target: cardTarget('card-1') };
  const x = h => button ? h.camera().x : h.positions.get('card-1').x - 100;
  const writes = h => button ? h.calls.panCommits : h.calls.drops.length;

  test(subject + ' uses release coordinates, even without any move or after lost capture', () => {
    for (const distance of [null, 4, 30]) {
      const h = createHarness();
      pointer(h, 'pointerdown', down);
      if (distance != null) pointer(h, 'pointermove', { clientX: distance });
      h.viewport.emit('lostpointercapture', pointerEvent());
      pointer(h, 'pointerup', { button, clientX: 90 });
      h.viewport.emit('lostpointercapture', pointerEvent());
      assert.equal(x(h), 90);
      assert.equal(writes(h), 1);
      assert.equal(h.calls.clicks.length, 0);
    }
  });

  test(subject + ' ends on the initiating mouse button, not the last button', () => {
    const h = createHarness();
    pointer(h, 'pointerdown', down);
    pointer(h, 'pointerdown', { button: button ? 0 : 2, buttons: 3, clientX: 12 });
    pointer(h, 'pointermove', { buttons: 3, clientX: 25 });
    pointer(h, 'pointermove', { button, buttons: button ? 1 : 2, clientX: 42 });
    pointer(h, 'pointerup', { button: button ? 0 : 2, buttons: 0, clientX: 90 });
    assert.equal(x(h), 42);
    assert.equal(writes(h), 1);
  });

  test(subject + ' does not jump to the cursor after a missed release', () => {
    const h = createHarness();
    pointer(h, 'pointerdown', down);
    pointer(h, 'pointermove', { clientX: 21 });
    h.viewport.emit('lostpointercapture', pointerEvent());
    pointer(h, 'pointermove', { button: -1, buttons: 0, clientX: 500 });
    assert.equal(x(h), 21);
    assert.equal(writes(h), 1);
    assert.equal(h.controller.hasActiveInput(), false);
  });
}

for (const reason of ['blur', 'pointercancel']) {
  test(reason + ' leaves a panned camera where it was last seen', () => {
    const h = createHarness();
    pointer(h, 'pointerdown', { button: 2 });
    pointer(h, 'pointermove', { clientX: 27 });
    h.eventTarget.emit(reason, pointerEvent());
    assert.equal(h.camera().x, 27);
    assert.equal(h.calls.panCommits, 1);
    assert.equal(h.controller.hasActiveInput(), false);
  });
}

test('Escape restores initial marquee selection even when current rectangle has no hits', () => {
  const h = createHarness();
  h.select(['card-2']);
  pointer(h, 'pointerdown');
  pointer(h, 'pointermove', { clientX: 50, clientY: 50 });
  assert.deepEqual(h.selected(), []);
  assert.equal(key(h, 'Escape').defaultPrevented, true);
  pointer(h, 'pointerup');
  assert.deepEqual(h.selected(), ['card-2']);
  key(h, 'Escape');
  assert.deepEqual(h.selected(), []);
});

for (const method of ['space', 'middle', 'right', 'touch']) {
  test(`${method} pans without changing card selection`, () => {
    const h = createHarness();
    h.select(['card-2']);
    if (method === 'space') key(h, 'Space');
    const options = method === 'touch'
      ? { pointerType: 'touch' }
      : { button: method === 'middle' ? 1 : method === 'right' ? 2 : 0, target: cardTarget('card-1') };
    pointer(h, 'pointerdown', options);
    pointer(h, 'pointermove', { clientX: 20, clientY: 15 });
    pointer(h, 'pointerup', options);
    assert.deepEqual(h.camera(), { x: 20, y: 15, scale: 1 });
    assert.deepEqual(h.selected(), ['card-2']);
    assert.equal(h.calls.panCommits, 1);
    assert.equal(h.calls.drops.length, 0);
    h.controller.handleKeyUp({ code: 'Space' });
    assert.equal(h.viewport.classList.contains('is-pan-ready'), false);
  });
}

test('Escape rolls back camera pan without committing; blur releases Space', () => {
  const h = createHarness();
  key(h, 'Space');
  pointer(h, 'pointerdown');
  pointer(h, 'pointermove', { clientX: 20 });
  key(h, 'Escape');
  pointer(h, 'pointerup');
  assert.deepEqual(h.camera(), { x: 0, y: 0, scale: 1 });
  assert.equal(h.calls.panCommits, 0);
  h.eventTarget.emit('blur', {});
  assert.equal(h.viewport.classList.contains('is-panning'), false);
  assert.equal(h.viewport.classList.contains('is-pan-ready'), false);
});

for (const modifier of ['ctrlKey', 'metaKey']) {
  test(`${modifier}+A works from empty selection and ignores context anchors`, () => {
    const h = createHarness();
    assert.equal(key(h, 'KeyA', { [modifier]: true }).defaultPrevented, true);
    assert.deepEqual(h.selected(), ['card-1', 'card-2']);
  });
}

test('keyboard shortcuts do not capture editors, buttons, blocked overlays or inactive views', () => {
  const editable = { closest: () => ({}) };
  for (const options of [
    { isBlocked: () => true },
    { canHandleKeyboard: () => false },
  ]) {
    const h = createHarness(options);
    assert.equal(key(h, 'Space').defaultPrevented, false);
    assert.equal(key(h, 'KeyA', { ctrlKey: true }).defaultPrevented, false);
    assert.deepEqual(h.selected(), []);
  }
  const h = createHarness();
  assert.equal(key(h, 'KeyA', { ctrlKey: true, target: editable }).defaultPrevented, false);
  assert.equal(key(h, 'Space', { target: editable }).defaultPrevented, false);
  const structured = createHarness({ canSelect: () => false });
  assert.equal(key(structured, 'KeyA', { ctrlKey: true }).defaultPrevented, false);
});

test('secondary pointers cannot move or finish another pointer gesture', () => {
  const h = createHarness();
  pointer(h, 'pointerdown', { target: cardTarget('card-1') });
  pointer(h, 'pointermove', { pointerId: 2, clientX: 30 });
  pointer(h, 'pointerup', { pointerId: 2 });
  assert.equal(h.calls.applied.length, 0);
  pointer(h, 'pointermove', { clientX: 10 });
  pointer(h, 'pointerup');
  assert.equal(h.calls.drops.length, 1);
});

test('becoming blocked cancels an active drag and suppresses zoom during gestures', () => {
  let blocked = false;
  const h = createHarness({ isBlocked: () => blocked });
  pointer(h, 'pointerdown', { target: cardTarget('card-1') });
  pointer(h, 'pointermove', { clientX: 10 });
  h.viewport.emit('wheel', { ...pointerEvent({ ctrlKey: true }), deltaMode: 0, deltaX: 0, deltaY: 20 });
  assert.equal(h.calls.zooms.length, 0);
  blocked = true;
  pointer(h, 'pointerup');
  assert.deepEqual(h.positions.get('card-1'), { x: 100, y: 200 });
  assert.equal(h.calls.drops.length, 0);
});

test('Shift dragging a context handle moves all islands without toggling selection', () => {
  const h = createHarness({
    hitTestContextHandle: () => ({
      contextItemId: 'context-1',
      islandMemberIds: ['card-1'],
      allMemberIds: ['context-1', 'card-1', 'card-2'],
    }),
  });
  h.select(['card-1']);
  pointer(h, 'pointerdown', { shiftKey: true });
  pointer(h, 'pointermove', { clientX: 10 });
  pointer(h, 'pointerup');
  assert.equal(h.calls.drops[0].changes.length, 3);
  assert.deepEqual(h.selected(), ['card-1']);
});

test('right pan reserves the canvas menu immediately but captures immediately and waits six screen pixels to move', () => {
  const h = createHarness({ clientToWorld: ({ x, y }) => ({ x: x * 2, y: y * 2 }) });
  const down = pointer(h, 'pointerdown', { button: 2, clientX: 10, clientY: 20 });
  assert.equal(down.defaultPrevented, false);
  assert.equal(h.viewport.hasPointerCapture(1), true);
  assert.equal(h.viewport.classList.contains('is-panning'), false);
  pointer(h, 'pointermove', { clientX: 15, clientY: 20 });
  assert.deepEqual(h.calls.pans, []);
  pointer(h, 'pointerup', { button: 2, clientX: 15, clientY: 20 });
  assert.equal(h.calls.panCommits, 0);
  assert.equal(contextMenu(h).defaultPrevented, true);

  pointer(h, 'pointerdown', { button: 2, clientX: 10, clientY: 20 });
  pointer(h, 'pointermove', { clientX: 16, clientY: 20 });
  assert.equal(h.viewport.hasPointerCapture(1), true);
  assert.equal(h.viewport.classList.contains('is-panning'), true);
  assert.deepEqual(h.camera(), { x: 6, y: 0, scale: 1 });
  pointer(h, 'pointermove', { clientX: 25, clientY: 23 });
  assert.deepEqual(h.camera(), { x: 15, y: 3, scale: 1 });
  pointer(h, 'pointerup', { button: 2 });
  assert.equal(h.calls.panCommits, 1);
  assert.equal(h.viewport.hasPointerCapture(1), false);
  assert.equal(h.viewport.classList.contains('is-panning'), false);
  assert.equal(contextMenu(h).defaultPrevented, true);
});

test('right pan takes precedence over cards and context handles without moving items', () => {
  const h = createHarness({
    hitTestContextHandle: () => ({ contextItemId: 'context-1', islandMemberIds: ['card-1'] }),
  });
  h.select(['card-2']);
  for (const target of [cardTarget('card-1'), backgroundTarget()]) {
    pointer(h, 'pointerdown', { target, button: 2 });
    pointer(h, 'pointermove', { clientX: 30, clientY: 20 });
    pointer(h, 'pointerup', { button: 2 });
    assert.equal(contextMenu(h).defaultPrevented, true);
  }
  assert.deepEqual(h.camera(), { x: 60, y: 40, scale: 1 });
  assert.deepEqual(h.selected(), ['card-2']);
  assert.deepEqual(h.positions.get('card-1'), { x: 100, y: 200 });
  assert.equal(h.calls.applied.length, 0);
  assert.equal(h.calls.drops.length, 0);
  assert.equal(h.calls.clicks.length, 0);
  assert.equal(h.calls.marquees.length, 0);
});

for (const menuTiming of ['before movement', 'before pointerup', 'after pointerup']) {
  test(`suppresses only the drag's context menu (${menuTiming})`, () => {
    const h = createHarness();
    pointer(h, 'pointerdown', { button: 2 });
    if (menuTiming === 'before movement') {
      assert.equal(contextMenu(h).defaultPrevented, true);
      assert.equal(h.viewport.hasPointerCapture(1), true);
    }
    pointer(h, 'pointermove', { clientX: 20 });
    assert.deepEqual(h.camera(), { x: 20, y: 0, scale: 1 });
    if (menuTiming === 'after pointerup') pointer(h, 'pointerup', { button: 2 });
    if (menuTiming !== 'before movement') assert.equal(contextMenu(h).defaultPrevented, true);
    if (menuTiming !== 'after pointerup') pointer(h, 'pointerup', { button: 2 });
    assert.equal(h.calls.panCommits, 1);
    assert.equal(h.calls.panCancels.length, 0);
    assert.equal(contextMenu(h).defaultPrevented, false);
    click(h, null, { button: 2 });
    assert.equal(contextMenu(h).defaultPrevented, true);
  });
}

test('a right click requests creation once at pointerdown coordinates, regardless of native menu timing', () => {
  for (const early of [true, false]) {
    const requests = [];
    const h = createHarness({
      clientToWorld: ({ x, y }) => ({ x: x * 2, y: y * 2 }),
      onContextRequest: request => requests.push(request),
    });
    const target = backgroundTarget();
    pointer(h, 'pointerdown', { button: 2, clientX: 10, clientY: 15, target });
    if (early) assert.equal(contextMenu(h).defaultPrevented, true);
    assert.deepEqual(requests, []);
    pointer(h, 'pointerup', { button: 2, clientX: 12, clientY: 17, target });
    if (!early) assert.equal(contextMenu(h).defaultPrevented, true);
    assert.deepEqual(requests, [{
      cardId: null, clientPoint: { x: 10, y: 15 }, worldPoint: { x: 20, y: 30 },
    }]);
    pointer(h, 'pointerdown', { button: 2, target });
    pointer(h, 'pointerup', { button: 2, clientX: 6, target });
    pointer(h, 'pointerdown', { button: 2, target });
    pointer(h, 'pointercancel', { button: 2, target });
    assert.equal(requests.length, 1);
  }
});

test('early contextmenu preserves the pending right pan and its six-pixel threshold', () => {
  const h = createHarness();
  h.select(['card-2']);
  pointer(h, 'pointerdown', { button: 2 });
  assert.equal(contextMenu(h).defaultPrevented, true);
  pointer(h, 'pointermove', { clientX: 5 });
  assert.deepEqual(h.calls.pans, []);
  assert.equal(h.viewport.hasPointerCapture(1), true);
  pointer(h, 'pointermove', { clientX: 50 });
  assert.deepEqual(h.camera(), { x: 50, y: 0, scale: 1 });
  assert.equal(h.viewport.classList.contains('is-panning'), true);
  pointer(h, 'pointerup', { button: 2 });
  assert.equal(h.calls.panCommits, 1);
  assert.equal(h.calls.panCancels.length, 0);
  assert.equal(h.viewport.hasPointerCapture(1), false);
  assert.deepEqual(h.selected(), ['card-2']);
  assert.equal(h.calls.applied.length, 0);
  click(h, 'card-1');
  assert.deepEqual(h.selected(), ['card-1']);
});

test('an early menu followed by release without movement leaves no stuck pan', () => {
  const h = createHarness();
  pointer(h, 'pointerdown', { button: 2 });
  assert.equal(contextMenu(h).defaultPrevented, true);
  pointer(h, 'pointerup', { button: 2 });
  pointer(h, 'pointermove', { clientX: 50 });
  assert.deepEqual(h.calls.pans, []);
  assert.equal(h.calls.panCommits, 0);
  click(h, 'card-1');
  assert.deepEqual(h.selected(), ['card-1']);
});

test('menu suppression stays inside the owning viewport before and after the pan', () => {
  const h = createHarness();
  const outside = backgroundTarget();
  pointer(h, 'pointerdown', { button: 2 });
  assert.equal(contextMenu(h, { target: outside }).defaultPrevented, false);
  pointer(h, 'pointermove', { clientX: 20 });
  pointer(h, 'pointerup', { button: 2 });
  assert.equal(contextMenu(h, { target: outside }).defaultPrevented, false);
  assert.equal(contextMenu(h).defaultPrevented, true);
  assert.equal(h.calls.panCommits, 1);
});

for (const cancel of ['escape', 'reset']) {
  test(`${cancel} rolls back a right pan without committing or leaking a menu on release`, () => {
    const h = createHarness();
    h.select(['card-1']);
    pointer(h, 'pointerdown', { button: 2 });
    pointer(h, 'pointermove', { clientX: 20 });
    if (cancel === 'escape') key(h, 'Escape');
    else h.controller.reset();
    pointer(h, 'pointermove', { clientX: 50 });
    pointer(h, 'pointerup', { button: 2 });
    assert.deepEqual(h.camera(), { x: 0, y: 0, scale: 1 });
    assert.deepEqual(h.selected(), ['card-1']);
    assert.equal(h.calls.panCommits, 0);
    assert.equal(h.calls.panCancels.length, 1);
    assert.equal(h.viewport.classList.contains('is-panning'), false);
    assert.equal(contextMenu(h).defaultPrevented, true);
  });
}

test('a later click outside the canvas clears unconsumed context-menu suppression', () => {
  const h = createHarness();
  pointer(h, 'pointerdown', { button: 2 });
  pointer(h, 'pointermove', { clientX: 20 });
  pointer(h, 'pointerup', { button: 2 });
  h.eventTarget.emit('pointerdown', pointerEvent({ button: 2 }));
  assert.equal(contextMenu(h).defaultPrevented, false);
});

test('right clicks on controls and blocked canvases remain native and do not pan', () => {
  for (const blocked of [false, true]) {
    const h = createHarness({ isBlocked: () => blocked });
    pointer(h, 'pointerdown', {
      button: 2,
      target: blocked ? backgroundTarget() : { closest: () => ({}) },
    });
    assert.equal(contextMenu(h).defaultPrevented, false);
    pointer(h, 'pointermove', { clientX: 20 });
    pointer(h, 'pointerup', { button: 2 });
    assert.equal(contextMenu(h).defaultPrevented, false);
    assert.equal(h.calls.pans.length, 0);
    assert.equal(h.calls.panCommits, 0);
  }
});

test('keyboard context menus are not swallowed after a drag whose menu never fired', () => {
  for (const shortcut of [{ key: 'ContextMenu' }, { key: 'F10', shiftKey: true }]) {
    const h = createHarness();
    pointer(h, 'pointerdown', { button: 2 });
    pointer(h, 'pointermove', { clientX: 20 });
    pointer(h, 'pointerup', { button: 2 });
    key(h, shortcut.key, shortcut);
    assert.equal(contextMenu(h).defaultPrevented, false);
  }
});

test('destroy removes context-menu interception and cancels an active right pan', () => {
  const h = createHarness();
  pointer(h, 'pointerdown', { button: 2 });
  pointer(h, 'pointermove', { clientX: 20 });
  h.controller.destroy();
  assert.equal(contextMenu(h).defaultPrevented, false);
  assert.deepEqual(h.camera(), { x: 0, y: 0, scale: 1 });
  pointer(h, 'pointerup', { button: 2 });
  assert.equal(h.calls.panCommits, 0);
});

function wheel(h, overrides = {}) {
  const event = {
    ...pointerEvent(), cancelable: true, deltaMode: 0, deltaX: 0, deltaY: 0,
    ...overrides,
  };
  h.viewport.emit('wheel', event);
  return event;
}

test('trackpad pans both axes, preserves cards/selection, and commits once after the burst', () => {
  const h = createHarness();
  h.select(['card-1']);
  assert.equal(wheel(h, { deltaX: 20, deltaY: -10 }).defaultPrevented, true);
  assert.deepEqual(h.camera(), { x: -20, y: 10, scale: 1 });
  h.clock.advance(100);
  wheel(h, { deltaX: 5, deltaY: 12 });
  h.clock.advance(149);
  assert.equal(h.calls.panCommits, 0);
  h.clock.advance(1);
  assert.equal(h.calls.panCommits, 1);
  assert.deepEqual(h.camera(), { x: -25, y: -2, scale: 1 });
  assert.deepEqual(h.positions.get('card-1'), { x: 100, y: 200 });
  assert.deepEqual(h.selected(), ['card-1']);
  assert.equal(h.calls.applied.length, 0);
  assert.equal(h.calls.zooms.length, 0);
});

for (const modifier of ['ctrlKey', 'metaKey']) {
  test(`wheel ${modifier} zooms at cursor and shares deferred camera persistence`, () => {
    const h = createHarness();
    wheel(h, { [modifier]: true, deltaY: 4, deltaMode: 1, clientX: 40, clientY: 50 });
    assert.deepEqual(h.calls.zooms, [[64, { x: 40, y: 50 }]]);
    assert.equal(h.calls.pans.length, 0);
    assert.equal(h.calls.panCommits, 0);
    h.clock.advance(150);
    assert.equal(h.calls.panCommits, 1);
  });
}

test('wheel leaves native controls, already-handled input and blocked overlays alone', () => {
  const nativeTarget = { closest: (selector) => selector.includes('[data-native-scroll]') ? {} : null };
  for (const overrides of [
    { target: nativeTarget }, { defaultPrevented: true }, { altKey: true },
  ]) {
    const h = createHarness();
    const event = wheel(h, { deltaY: 10, ...overrides });
    assert.equal(h.calls.pans.length, 0);
    assert.equal(event.defaultPrevented, Boolean(overrides.defaultPrevented));
  }
  const h = createHarness({ isBlocked: () => true });
  assert.equal(wheel(h, { deltaY: 10 }).defaultPrevented, false);
});

test('wheel pans over card buttons without changing focus', () => {
  const h = createHarness();
  let focused = false;
  h.viewport.focus = () => { focused = true; };
  wheel(h, { deltaX: 10, target: { closest: (selector) => selector.startsWith('button') ? {} : null } });
  assert.equal(h.camera().x, -10);
  assert.equal(focused, false);
});

test('starting a pointer gesture commits wheel navigation before its rollback snapshot', () => {
  const h = createHarness();
  wheel(h, { deltaX: 30 });
  pointer(h, 'pointerdown', { button: 2 });
  assert.equal(h.calls.panCommits, 1);
  assert.deepEqual(h.clock.pending(), { frames: 0, timers: 0 });
  pointer(h, 'pointermove', { clientX: 50 });
  assert.equal(wheel(h, { deltaX: 100 }).defaultPrevented, true);
  key(h, 'Escape');
  assert.deepEqual(h.camera(), { x: -30, y: 0, scale: 1 });
  h.clock.advance(1000);
  assert.equal(h.calls.panCommits, 1);
});

test('arrow tap moves immediately; held movement ignores OS repeats and commits on release', () => {
  const h = createHarness();
  h.select(['card-1']);
  assert.equal(key(h, 'ArrowRight').defaultPrevented, true);
  assert.equal(h.camera().x, -24);
  key(h, 'ArrowRight', { repeat: true });
  assert.equal(h.camera().x, -24);
  assert.deepEqual(h.clock.pending(), { frames: 1, timers: 0 });
  h.clock.frame(50);
  assert.equal(h.camera().x, -48);
  h.controller.handleKeyUp({ key: 'ArrowRight' });
  h.clock.frame(100);
  assert.equal(h.camera().x, -48);
  assert.equal(h.calls.panCommits, 1);
  assert.deepEqual(h.clock.pending(), { frames: 0, timers: 0 });
  assert.deepEqual(h.selected(), ['card-1']);
  assert.equal(h.calls.applied.length, 0);
});

test('Shift accelerates keyboard navigation and release restores normal speed', () => {
  const h = createHarness();
  key(h, 'ArrowDown', { shiftKey: true });
  assert.equal(h.camera().y, -72);
  h.clock.frame(50);
  assert.equal(h.camera().y, -144);
  h.controller.handleKeyUp({ key: 'Shift', shiftKey: false });
  h.clock.frame(50);
  assert.equal(h.camera().y, -168);
});

test('diagonal keyboard pan has constant speed and releasing one key keeps the other moving', () => {
  const h = createHarness();
  key(h, 'ArrowRight');
  key(h, 'ArrowDown');
  const before = { ...h.camera() };
  h.clock.frame(50);
  assert.ok(Math.abs(Math.hypot(h.camera().x - before.x, h.camera().y - before.y) - 24) < 1e-8);
  h.controller.handleKeyUp({ key: 'ArrowDown' });
  const y = h.camera().y;
  h.clock.frame(50);
  assert.equal(h.camera().y, y);
  assert.equal(h.calls.panCommits, 0);
});

test('arrow shortcuts require canvas focus and ignore modifiers, editors, IME and gestures', () => {
  for (const options of [
    { hasNavigationFocus: () => false }, { isBlocked: () => true }, { canHandleKeyboard: () => false },
  ]) {
    const h = createHarness(options);
    assert.equal(key(h, 'ArrowRight').defaultPrevented, false);
    assert.equal(h.calls.pans.length, 0);
  }
  for (const options of [
    { ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true },
    { target: { closest: () => ({}) } },
  ]) {
    const h = createHarness();
    assert.equal(key(h, 'ArrowRight', options).defaultPrevented, false);
    assert.equal(h.calls.pans.length, 0);
  }
  const h = createHarness();
  pointer(h, 'pointerdown', { target: cardTarget('card-1') });
  key(h, 'ArrowRight');
  wheel(h, { deltaX: 40 });
  assert.equal(h.calls.pans.length, 0);
});

for (const stop of ['viewport blur', 'window blur', 'hidden', 'pagehide', 'reset', 'destroy']) {
  test(`${stop} stops and flushes camera navigation with no stale callbacks`, () => {
    for (const input of ['wheel', 'keyboard']) {
      const h = createHarness();
      if (input === 'wheel') wheel(h, { deltaX: 10 });
      else key(h, 'ArrowRight');
      const before = { ...h.camera() };
      if (stop === 'viewport blur') h.viewport.emit('blur', {});
      else if (stop === 'window blur') h.eventTarget.emit('blur', {});
      else if (stop === 'pagehide') h.eventTarget.emit('pagehide', {});
      else if (stop === 'hidden') {
        h.documentTarget.hidden = true;
        h.documentTarget.emit('visibilitychange', {});
      } else h.controller[stop]();
      h.clock.frame(1000);
      assert.deepEqual(h.clock.pending(), { frames: 0, timers: 0 });
      assert.deepEqual(h.camera(), before);
      assert.equal(h.calls.panCommits, 1);
    }
  });
}

test('keyboard stops if canvas becomes blocked; wheel takes over without a second moving camera', () => {
  let blocked = false;
  const h = createHarness({ isBlocked: () => blocked });
  key(h, 'ArrowRight');
  blocked = true;
  h.clock.frame();
  assert.equal(h.camera().x, -24);
  assert.equal(h.calls.panCommits, 1);
  blocked = false;
  key(h, 'ArrowRight');
  wheel(h, { deltaY: 20 });
  const after = { ...h.camera() };
  h.clock.frame(50);
  assert.deepEqual(h.camera(), after);
  h.clock.advance(150);
  assert.equal(h.calls.panCommits, 3);
});
