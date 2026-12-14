import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Window } from 'happy-dom';
import { THOUGHT_KINDS } from '../domain/thought-kinds.js';
import { thoughtCardPresentation } from './thought-card-presentation.js';
import { createThoughtKindPicker } from './thought-kind-picker.js';

function mount(t, value = 'hypothesis') {
  const browser = new Window();
  const root = browser.document.createElement('div');
  browser.document.body.append(root);
  const changes = [];
  const picker = createThoughtKindPicker({ root, onChange: (kind) => changes.push(kind) });
  picker.render({ value });
  t.after(() => { picker.destroy(); browser.close(); });
  const trigger = root.querySelector('button');
  const options = [...root.querySelectorAll('[role="option"]')];
  const key = (key, target = browser.document.activeElement) => target.dispatchEvent(
    new browser.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  );
  return { browser, root, picker, trigger, options, changes, key };
}

test('picker reuses all card presentations and marks only the selected type', (t) => {
  const h = mount(t);
  assert.equal(h.options.length, THOUGHT_KINDS.length);
  for (const [index, kind] of THOUGHT_KINDS.entries()) {
    const option = h.options[index];
    assert.equal(option.dataset.thoughtKind, kind);
    assert.ok(option.textContent.includes(thoughtCardPresentation(kind).label));
    assert.equal(option.getAttribute('aria-selected'), String(kind === 'hypothesis'));
  }
  h.trigger.click();
  assert.equal(h.picker.isOpen(), true);
  assert.equal(h.trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(h.browser.document.activeElement, h.options[4]);
  h.options[3].click();
  assert.deepEqual(h.changes, ['question']);
  assert.equal(h.picker.isOpen(), false);
  assert.equal(h.browser.document.activeElement, h.trigger);
});

test('keyboard navigation selects a draft; Escape closes only the picker and restores focus', (t) => {
  const h = mount(t);
  let escapedToParent = false;
  h.browser.document.addEventListener('keydown', () => { escapedToParent = true; });
  h.key('ArrowDown', h.trigger);
  h.key('ArrowRight');
  assert.equal(h.browser.document.activeElement, h.options[5]);
  h.key('ArrowUp');
  assert.equal(h.browser.document.activeElement, h.options[3]);
  h.key('Home');
  assert.equal(h.browser.document.activeElement, h.options[0]);
  h.key('End');
  assert.equal(h.browser.document.activeElement, h.options.at(-1));
  h.key('Enter');
  assert.deepEqual(h.changes, [THOUGHT_KINDS.at(-1)]);
  h.trigger.click();
  h.key('Escape');
  assert.equal(h.picker.isOpen(), false);
  assert.equal(escapedToParent, false);
  assert.equal(h.browser.document.activeElement, h.trigger);
  assert.deepEqual(h.changes, [THOUGHT_KINDS.at(-1)]);
});

test('outside click and tab-away close without selecting; busy and destroyed pickers cannot reopen', (t) => {
  const h = mount(t);
  h.picker.open();
  h.browser.document.body.dispatchEvent(new h.browser.PointerEvent('pointerdown', { bubbles: true }));
  assert.equal(h.picker.isOpen(), false);
  h.picker.open();
  const outside = h.browser.document.createElement('input');
  h.browser.document.body.append(outside);
  outside.focus();
  assert.equal(h.picker.isOpen(), false);
  h.picker.open();
  h.picker.render({ value: 'question', disabled: true });
  assert.equal(h.picker.isOpen(), false);
  assert.equal(h.trigger.disabled, true);
  h.picker.open();
  assert.equal(h.picker.isOpen(), false);
  h.options[0].click();
  assert.deepEqual(h.changes, []);
  h.picker.destroy();
  assert.equal(h.root.children.length, 0);
});

test('unknown kinds are displayed honestly without silently selecting thought', (t) => {
  const h = mount(t, 'future_kind');
  assert.match(h.trigger.textContent, /Other type/);
  assert.ok(h.options.every((option) => option.getAttribute('aria-selected') === 'false'));
  assert.deepEqual(h.changes, []);
});

for (const theme of ['light', 'dark']) {
  test(`${theme} picker uses the mockup's rectangular trigger, two columns and solid selection`, (t) => {
    const h = mount(t);
    const { document } = h.browser;
    document.documentElement.dataset.theme = theme;
    const style = document.createElement('style');
    style.textContent = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    document.head.append(style);
    h.trigger.click();
    const css = (element) => h.browser.getComputedStyle(element);
    assert.equal(css(h.trigger).borderRadius, '13px');
    assert.equal(css(h.trigger).minHeight, '44px');
    assert.equal(css(h.trigger.querySelector('.icon')).width, '24px');
    assert.equal(css(h.trigger.querySelector('.icon')).color, theme === 'dark' ? '#b49bd0' : '#7145a0');
    assert.equal(css(h.root.querySelector('[role="listbox"]')).gridTemplateColumns, 'repeat(2, minmax(0, 1fr))');
    assert.equal(css(h.options[4]).backgroundColor, theme === 'dark' ? '#6b517c' : '#e5d7ee');
    assert.equal(css(h.root.querySelector('.thought-kind-picker__menu')).backgroundColor,
      theme === 'dark' ? '#302735' : '#fffaf7');
  });
}
