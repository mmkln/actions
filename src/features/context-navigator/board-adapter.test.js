import assert from 'node:assert/strict';
import test from 'node:test';
import { createBoardWithContextNavigator } from './board-adapter.js';

test('adapter composes lifecycle, mutually excludes overlays and destroys once', () => {
  const calls = [];
  let baseOptions;
  let featureOptions;
  let boardOpen = false;
  let featureOpen = false;
  const methods = (prefix) => Object.fromEntries(['activate', 'deactivate', 'render', 'refresh', 'setDisabled', 'reset', 'destroy'].map((name) => [name, (...args) => calls.push([`${prefix}.${name}`, ...args])]));
  const base = {
    ...methods('board'),
    isOverlayOpen: () => boardOpen,
    closePalette() { boardOpen = false; calls.push(['board.closePalette']); },
    closeOverlay() { boardOpen = false; },
    openPalette() { boardOpen = true; baseOptions.onOpen(); },
  };
  const feature = {
    ...methods('feature'), isOpen: () => featureOpen,
    close() { featureOpen = false; },
    handleKeyDown: () => true, handleKeyUp: () => true,
  };
  const originalKeys = Object.keys(base);
  const adapter = createBoardWithContextNavigator({ onOpen: () => calls.push(['existing.onOpen']) }, {}, {
    createBase(options) { baseOptions = options; return base; },
    createNavigator(options) { featureOptions = options; return feature; },
  });
  adapter.activate({ mode: 'board' }); adapter.setDisabled(false); adapter.render(); adapter.refresh();
  featureOpen = true;
  assert.equal(adapter.isOverlayOpen(), true);
  adapter.openPalette();
  assert.equal(featureOpen, false);
  featureOptions.onOpen();
  assert.equal(boardOpen, false);
  assert.equal(adapter.handleKeyDown({}), true);
  assert.equal(adapter.handleKeyUp({}), true);
  adapter.deactivate(); adapter.reset(); adapter.destroy(); adapter.destroy();
  assert.equal(calls.filter(([name]) => name === 'board.destroy').length, 1);
  assert.equal(calls.filter(([name]) => name === 'feature.destroy').length, 1);
  assert.ok(calls.some(([name]) => name === 'existing.onOpen'));
  assert.deepEqual(Object.keys(base), originalKeys);
});
