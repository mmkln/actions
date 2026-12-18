import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { createContextNavigator } from './controller.js';

function harness(t) {
  const window = new Window({ width: 1200, height: 900, url: 'http://localhost/' });
  const document = window.document;
  const root = document.createElement('main');
  document.body.append(root);
  const viewport = document.createElement('div');
  viewport.tabIndex = 0;
  viewport.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1200, height: 900 });
  root.append(viewport);
  let boardState = { accountId: 'user', canvasId: 'canvas', contexts: Array.from({ length: 8 }, (_, i) => ({ id: `v${i}`, title: `Context ${i}` })) };
  let allowed = true;
  let geometryAvailable = true;
  let camera = { x: 10, y: 20, scale: .8 };
  const moves = [];
  const ports = {
    mountPoint: root, viewport, storage: window.localStorage,
    readBoardState: () => structuredClone(boardState), canOpen: () => allowed,
    getContextGeometry: () => geometryAvailable ? ({ islands: [{ bounds: { minX: 1000, minY: 1000, maxX: 1200, maxY: 1100 }, memberIds: ['a'] }] }) : null,
    camera: {
      read: () => ({ ...camera }),
      fitBounds(bounds) { camera = { x: -bounds.x, y: -bounds.y, scale: 1 }; moves.push(camera); },
      restore(value) { camera = value; moves.push(camera); },
    },
  };
  const navigator = createContextNavigator(ports);
  navigator.activate(); navigator.setDisabled(false); viewport.focus();
  const key = (type, options = {}) => {
    const event = new window.KeyboardEvent(type, { code: 'KeyC', key: 'c', cancelable: true, bubbles: true, ...options });
    document.activeElement.dispatchEvent(event);
    return navigator[type === 'keyup' ? 'handleKeyUp' : 'handleKeyDown'](event);
  };
  const move = (x, y, target = viewport) => target.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y }));
  t.after(() => { navigator.destroy(); window.close(); });
  return {
    navigator, root, window, document, viewport, ports, key, move, moves,
    setBoardState(value) { boardState = value; navigator.refresh(); },
    getBoardState: () => structuredClone(boardState),
    setAllowed(value) { allowed = value; }, setGeometry(value) { geometryAvailable = value; },
    input: () => root.querySelector('input'),
    click(selector) { root.querySelector(selector).click(); },
  };
}

test('hold C release without movement cancels; intentional sector movement navigates once', (t) => {
  const h = harness(t);
  h.move(600, 450);
  assert.equal(h.key('keydown'), true);
  h.key('keyup');
  assert.equal(h.navigator.isOpen(), false);
  assert.equal(h.moves.length, 0);
  h.move(600, 450); h.key('keydown');
  h.key('keydown', { repeat: true });
  h.move(600, 266, h.root.querySelector('dialog'));
  h.key('keyup'); h.key('keyup');
  assert.equal(h.moves.length, 1);
  h.navigator.open();
  h.click('.context-navigator__back');
  assert.deepEqual(h.moves[1], { x: 10, y: 20, scale: .8 });
});

test('focusing search latches the menu; releasing C cannot navigate, Enter searches all contexts', (t) => {
  const h = harness(t);
  h.move(600, 450); h.key('keydown');
  h.input().focus();
  h.input().value = 'Context 7';
  h.input().dispatchEvent(new h.window.Event('input'));
  h.key('keyup');
  assert.equal(h.navigator.isOpen(), true);
  assert.equal(h.moves.length, 0);
  assert.equal(h.root.querySelectorAll('[data-context-id]').length, 1);
  h.key('keydown', { code: 'Enter', key: 'Enter' });
  assert.equal(h.moves.length, 1);
});

test('shortcuts ignore typing, modifiers, repeats, composition and blocked gestures', (t) => {
  const h = harness(t);
  for (const options of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }, { repeat: true }, { isComposing: true }]) {
    assert.equal(h.key('keydown', options), false);
  }
  const input = h.document.createElement('input'); h.root.append(input); input.focus();
  assert.equal(h.key('keydown'), false);
  h.viewport.focus(); h.setAllowed(false);
  assert.equal(h.key('keydown'), false);
  assert.equal(h.navigator.isOpen(), false);
});

test('blur and deactivation cancel holds without camera changes', (t) => {
  const h = harness(t);
  h.move(600, 450); h.key('keydown');
  h.move(600, 266, h.root.querySelector('dialog'));
  h.window.dispatchEvent(new h.window.Event('blur'));
  h.key('keyup');
  assert.equal(h.navigator.isOpen(), false);
  assert.equal(h.moves.length, 0);
  h.navigator.open(); h.navigator.deactivate();
  assert.equal(h.root.querySelector('.context-navigator__launcher').hidden, true);
});

test('rename and delete preserve other slots; account/canvas changes cancel and clear history', (t) => {
  const h = harness(t);
  h.navigator.open();
  h.click('[data-slot="0"]');
  h.navigator.open();
  const next = h.getBoardState();
  next.contexts[1].title = 'Renamed'; next.contexts = next.contexts.filter(({ id }) => id !== 'v0');
  h.setBoardState(next);
  assert.match(h.root.querySelector('[data-slot="0"]').textContent, /Pin/);
  assert.equal(h.root.querySelector('[data-slot="1"]').textContent, 'Renamed');
  h.setBoardState({ ...next, canvasId: 'another' });
  assert.equal(h.navigator.isOpen(), false);
  h.navigator.open();
  assert.equal(h.root.querySelector('.context-navigator__back').disabled, true);
});

test('missing geometry refuses navigation without changing camera', (t) => {
  const h = harness(t);
  h.navigator.open(); h.setGeometry(false); h.click('[data-slot="0"]');
  assert.equal(h.moves.length, 0);
  assert.equal(h.navigator.isOpen(), true);
  assert.match(h.root.querySelector('[role="status"]').textContent, /not ready/);
});

test('pin replacement is explicit, persistent and does not navigate', (t) => {
  const h = harness(t);
  h.navigator.open(); h.input().focus();
  h.click('[data-pin="v7"]');
  assert.equal(h.root.querySelectorAll('[data-replace]').length, 6);
  h.click('[data-replace="2"]');
  assert.equal(h.moves.length, 0);
  h.navigator.close(); h.navigator.open();
  assert.equal(h.root.querySelector('[data-slot="2"]').textContent, 'Context 7');
});

test('destroy removes DOM/listeners and a fresh mount has no inherited state or duplicate controls', (t) => {
  const h = harness(t);
  h.navigator.open(); h.navigator.destroy(); h.navigator.destroy();
  assert.equal(h.root.querySelector('.context-navigator'), null);
  h.window.dispatchEvent(new h.window.Event('blur'));
  assert.equal(h.key('keydown'), false);
  const fresh = createContextNavigator(h.ports);
  fresh.activate(); fresh.setDisabled(false); fresh.open();
  assert.equal(h.root.querySelectorAll('.context-navigator').length, 1);
  assert.equal(h.root.querySelector('.context-navigator__back').disabled, true);
  fresh.destroy();
});
