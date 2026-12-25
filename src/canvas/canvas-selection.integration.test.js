import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Window } from 'happy-dom';

import { mountApp } from '../app.js';
import { THOUGHT_KINDS } from '../domain/thought-kinds.js';

// Exercise the real app wiring with isolated DOM, resources and persistence.
// Canvas drawing itself is covered by geometry renderer tests.
async function mountCanvas(t, { knowledgeKind = 'thought', link = null, updateResource = null, free = false } = {}) {
  const browser = new Window({ url: 'http://localhost/' });
  if (free) browser.localStorage.setItem('actions:canvas-grid:test', JSON.stringify({ snap: false }));
  const frames = new Map();
  let frameId = 0;
  browser.requestAnimationFrame = (callback) => {
    frames.set(++frameId, callback);
    return frameId;
  };
  browser.cancelAnimationFrame = (id) => frames.delete(id);
  const context = new Proxy({}, { get: (target, key) => target[key] ?? (() => {}) });
  browser.HTMLCanvasElement.prototype.getContext = () => context;
  const values = {
    window: browser,
    history: browser.history,
    document: browser.document,
    navigator: browser.navigator,
    Element: browser.Element,
    AbortController: browser.AbortController,
    ResizeObserver: browser.ResizeObserver,
    localStorage: browser.localStorage,
    getComputedStyle: browser.getComputedStyle.bind(browser),
    requestAnimationFrame: browser.requestAnimationFrame,
    cancelAnimationFrame: browser.cancelAnimationFrame,
    Path2D: class { rect() {} },
  };
  const previous = new Map(Object.keys(values).map((name) => [
    name, Object.getOwnPropertyDescriptor(globalThis, name),
  ]));
  for (const [name, value] of Object.entries(values)) {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  t.after(async () => {
    await browser.happyDOM.abort();
    browser.close();
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });

  const root = browser.document.createElement('div');
  browser.document.body.append(root);
  const styles = browser.document.createElement('style');
  styles.textContent = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  browser.document.head.append(styles);
  const items = [
    { id: 'a', kind: 'action', resource_id: 'resource-a', x: 100, y: 200 },
    { id: 'b', kind: 'thought', resource_id: 'resource-b', x: 500, y: 200 },
    { id: 'v', kind: 'context', resource_id: 'resource-v', x: 900, y: 500 },
  ];
  const writes = [];
  const catalogWrites = [];
  mountApp(root, {
    api: {
      getCanvas: async () => ({ id: 'board', revision: 1, items: structuredClone(items), connections: [] }),
      updateLayout: async (payload) => {
        writes.push(payload);
        return { revision: writes.length + 1 };
      },
    },
    catalogApi: {
      update: async (change) => {
        catalogWrites.push(change);
        if (updateResource) return updateResource(change);
        return { resource: {
          kind: change.kind, resource_id: change.resourceId,
          title: change.title ?? change.resourceId, version: change.version + 1,
          knowledge_kind: change.knowledgeKind ?? knowledgeKind,
          ...(link ? { link } : {}),
        } };
      },
      resolve: async (references) => ({
        results: references.map((reference) => ({
          ...reference, title: reference.resource_id, version: 1,
          ...(reference.kind === 'thought' ? { knowledge_kind: knowledgeKind, ...(link ? { link } : {}) } : {}),
        })),
      }),
      search: async () => ({ results: [], unavailable_sources: [] }),
    },
    actionGraphApi: { getGraph: async () => ({ actions: [{ id: 'resource-a', title: 'Action A' }], relations: [] }) },
    upstreamApi: { list: async () => ({ results: [] }) },
    authSession: {
      restore: async () => ({ status: 'authenticated', user: { id: 'test', email: 'test@example.com' } }),
    },
    themeController: { subscribe(callback) { callback({ mode: 'dark' }); return () => {}; } },
  });

  async function flush() {
    for (let turn = 0; turn < 8; turn += 1) {
      await new Promise((resolve) => setImmediate(resolve));
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback(performance.now()));
    }
  }
  await flush();
  const viewport = root.querySelector('[data-canvas-viewport]');
  const card = (id) => root.querySelector(`.canvas-card-position[data-item-id="${id}"]`);
  const selected = () => [...root.querySelectorAll('.is-canvas-selected')].map((element) => element.dataset.itemId);
  const marquee = root.querySelector('[data-canvas-selection-marquee]');
  const world = root.querySelector('[data-canvas-world]');
  let lastPoint;
  let buttons = 0;
  function pointer(type, target = viewport, options = {}) {
    if (type === 'pointerdown') buttons = [1, 4, 2][options.button ?? 0];
    if (type === 'pointerup' || type === 'pointercancel') buttons = 0;
    const event = new browser.PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0,
      buttons, ...(type === 'pointerup' && lastPoint), ...options,
    });
    lastPoint = { clientX: event.clientX, clientY: event.clientY };
    target.dispatchEvent(event);
  }
  function click(id, options = {}) {
    const target = id ? card(id).querySelector('.canvas-card') : viewport;
    pointer('pointerdown', target, options);
    pointer('pointerup', target, options);
  }
  function contextMenu(target = viewport) {
    const event = new browser.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    target.dispatchEvent(event);
    return event;
  }
  function key(code, options = {}, target = browser.document.activeElement) {
    const event = new browser.KeyboardEvent('keydown', {
      bubbles: true, cancelable: true, code, key: code === 'Space' ? ' ' : code, ...options,
    });
    target.dispatchEvent(event);
    return event;
  }
  assert.equal(card('a').textContent.includes('resource-a'), true);
  return { browser, root, card, selected, viewport, world, marquee, pointer, click, contextMenu, key, flush, writes, catalogWrites };
}

test('real app: link navigation does not start a drag or open the editor', async (t) => {
  const h = await mountCanvas(t, { knowledgeKind: 'link', link: { url: 'https://example.com/notes' } });
  assert.equal(h.card('b').querySelector('.thought-card__domain').textContent, 'example.com');
  const external = h.card('b').querySelector('.thought-card__external');
  for (let click = 0; click < 2; click += 1) {
    h.pointer('pointerdown', external, { clientX: 510, clientY: 210 });
    h.pointer('pointermove', external, { clientX: 610, clientY: 310 });
    h.pointer('pointerup', external, { clientX: 610, clientY: 310 });
  }
  await h.flush();
  assert.equal(h.writes.length, 0);
  assert.equal(h.root.querySelector('[data-resource-editor-backdrop]').hidden, true);
});

for (const theme of ['light', 'dark']) {
  test(`real editor: ${theme} thought modal exposes the picker above the text`, async (t) => {
    const h = await mountCanvas(t, { knowledgeKind: 'hypothesis' });
    h.browser.document.documentElement.dataset.theme = theme;
    h.click('b'); h.click('b');
    const backdrop = h.root.querySelector('[data-resource-editor-backdrop]');
    assert.equal(backdrop.hidden, false);
    assert.equal(backdrop.dataset.resourceKind, 'thought');
    assert.match(backdrop.querySelector('h2').textContent, /Edit thought/);
    const picker = backdrop.querySelector('[data-resource-editor-kind]');
    assert.equal(picker.hidden, false);
    assert.equal(picker.querySelector('button').disabled, false);
    assert.equal(h.root.querySelector('[data-thoughts-connection]'), null);
    assert.equal(h.root.querySelector('[data-thoughts-connection-open]'), null);
    assert.equal(backdrop.querySelector('[data-resource-editor-connect]'), null);
    const css = (element) => h.browser.getComputedStyle(element);
    assert.notEqual(css(picker).display, 'none');
    assert.equal(css(backdrop.querySelector('.resource-editor')).borderRadius, '28px');
    assert.equal(css(backdrop.querySelector('textarea')).minHeight, '196px');
    assert.equal(css(backdrop.querySelector('textarea')).fontSize, '20px');
    assert.equal(css(backdrop.querySelector('.resource-editor__save')).backgroundColor, '#7950a6');
    picker.querySelector('button').click();
    assert.equal(picker.querySelectorAll('[role="option"]').length, THOUGHT_KINDS.length);
  });
}

for (const knowledgeKind of THOUGHT_KINDS) {
  test(`real editor: save type ${knowledgeKind} updates canvas immediately without layout writes`, async (t) => {
    const h = await mountCanvas(t, { knowledgeKind: knowledgeKind === 'thought' ? 'quote' : 'thought' });
    h.click('b');
    h.click('b');
    await h.flush();
    const editor = h.root.querySelector('[data-resource-editor-backdrop]');
    const save = editor.querySelector('[data-resource-editor-save]');
    const transform = h.card('b').style.transform;
    assert.equal(editor.hidden, false);
    assert.equal(save.disabled, true);
    editor.querySelector('.thought-kind-picker__trigger').click();
    editor.querySelector(`[data-thought-kind="${knowledgeKind}"]`).click();
    assert.equal(save.disabled, false);
    assert.equal(h.catalogWrites.length, 0);
    save.click();
    await h.flush();
    assert.deepEqual(h.catalogWrites, [{
      kind: 'thought', resourceId: 'resource-b', knowledgeKind, version: 1,
    }]);
    assert.equal(editor.hidden, true);
    assert.equal(h.card('b').dataset.knowledgeKind, knowledgeKind);
    assert.equal(h.card('b').querySelector('article').dataset.knowledgeKind, knowledgeKind);
    assert.equal(h.card('b').style.transform, transform);
    assert.equal(h.writes.length, 0);
    h.click('b'); h.click('b');
    assert.equal(editor.hidden, false);
    assert.equal(editor.querySelector(`[data-thought-kind="${knowledgeKind}"]`).getAttribute('aria-selected'), 'true');
    assert.equal(save.disabled, true);
  });
}

test('real editor: Escape closes picker first, discards draft second; other entities have no type picker', async (t) => {
  const h = await mountCanvas(t, { knowledgeKind: 'quote' });
  h.click('b'); h.click('b');
  await h.flush();
  const editor = h.root.querySelector('[data-resource-editor-backdrop]');
  const trigger = editor.querySelector('.thought-kind-picker__trigger');
  trigger.click();
  h.key('Escape');
  assert.equal(editor.hidden, false);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  trigger.click();
  editor.querySelector('[data-thought-kind="hypothesis"]').click();
  h.key('Escape');
  assert.equal(editor.hidden, true);
  h.click('b'); h.click('b');
  assert.equal(editor.hidden, false);
  assert.equal(editor.querySelector('[data-resource-editor-save]').disabled, true);
  assert.equal(editor.querySelector('[data-thought-kind="quote"]').getAttribute('aria-selected'), 'true');
  assert.equal(h.card('b').dataset.knowledgeKind, 'quote');
  assert.equal(h.catalogWrites.length, 0);
  h.key('Escape');
  h.click('a'); h.click('a');
  assert.equal(editor.querySelector('[data-resource-editor-kind]').hidden, true);
});

test('real editor: pending save blocks duplicate writes and conflicts preserve both draft fields', async (t) => {
  let rejectUpdate;
  const pending = new Promise((resolve, reject) => { rejectUpdate = reject; });
  const h = await mountCanvas(t, { updateResource: () => pending });
  h.click('b'); h.click('b');
  await h.flush();
  const editor = h.root.querySelector('[data-resource-editor-backdrop]');
  const field = editor.querySelector('textarea');
  field.value = 'Updated text';
  field.dispatchEvent(new h.browser.Event('input', { bubbles: true }));
  editor.querySelector('.thought-kind-picker__trigger').click();
  editor.querySelector('[data-thought-kind="question"]').click();
  const save = editor.querySelector('[data-resource-editor-save]');
  save.click();
  save.click();
  assert.equal(save.disabled, true);
  assert.equal(field.disabled, true);
  assert.equal(editor.querySelector('.thought-kind-picker__trigger').disabled, true);
  assert.equal(h.catalogWrites.length, 1);
  h.key('Escape');
  assert.equal(editor.hidden, false);
  rejectUpdate(Object.assign(new Error('Conflict'), { status: 409 }));
  await h.flush();
  assert.equal(editor.hidden, false);
  assert.equal(field.value, 'Updated text');
  assert.equal(editor.querySelector('[data-thought-kind="question"]').getAttribute('aria-selected'), 'true');
  assert.match(editor.querySelector('[data-resource-editor-error]').textContent, /changed elsewhere/);
  assert.equal(h.card('b').dataset.knowledgeKind, 'thought');
  assert.deepEqual(h.catalogWrites, [{
    kind: 'thought', resourceId: 'resource-b', title: 'Updated text', knowledgeKind: 'question', version: 1,
  }]);
});

test('real editor: outside click dismisses the picker before dismissing the modal', async (t) => {
  const h = await mountCanvas(t);
  h.click('b'); h.click('b');
  await h.flush();
  const editor = h.root.querySelector('[data-resource-editor-backdrop]');
  const trigger = editor.querySelector('.thought-kind-picker__trigger');
  trigger.click();
  h.pointer('pointerdown', editor);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(editor.hidden, false);
  assert.equal(h.browser.document.activeElement, trigger);
  h.pointer('pointerdown', editor);
  assert.equal(editor.hidden, true);
  assert.equal(h.catalogWrites.length, 0);
});

test('real editor: text-only edit preserves the subtype without a connection step', async (t) => {
  const h = await mountCanvas(t, { knowledgeKind: 'hypothesis' });
  h.click('b'); h.click('b');
  await h.flush();
  const editor = h.root.querySelector('[data-resource-editor-backdrop]');
  assert.equal(editor.querySelector('.thought-kind-picker__trigger').disabled, false);
  const field = editor.querySelector('textarea');
  field.value = 'Changed text only';
  field.dispatchEvent(new h.browser.Event('input', { bubbles: true }));
  editor.querySelector('[data-resource-editor-save]').click();
  await h.flush();
  assert.deepEqual(h.catalogWrites, [{ kind: 'thought', resourceId: 'resource-b', title: 'Changed text only', version: 1 }]);
  assert.equal(h.card('b').dataset.knowledgeKind, 'hypothesis');
  assert.equal(editor.hidden, true);
});

test('real editor: text and type save together and the next edit uses the returned revision', async (t) => {
  const h = await mountCanvas(t);
  h.click('b'); h.click('b');
  await h.flush();
  const editor = h.root.querySelector('[data-resource-editor-backdrop]');
  const field = editor.querySelector('textarea');
  field.value = 'Updated text';
  field.dispatchEvent(new h.browser.Event('input', { bubbles: true }));
  assert.equal(editor.querySelector('.thought-kind-picker__trigger').disabled, false);
  editor.querySelector('.thought-kind-picker__trigger').click();
  editor.querySelector('[data-thought-kind="question"]').click();
  editor.querySelector('[data-resource-editor-save]').click();
  await h.flush();
  assert.deepEqual(h.catalogWrites, [{ kind: 'thought', resourceId: 'resource-b', title: 'Updated text', knowledgeKind: 'question', version: 1 }]);
  assert.equal(editor.hidden, true);
  assert.equal(h.card('b').dataset.knowledgeKind, 'question');
  assert.match(h.card('b').textContent, /Updated text/);
  h.click('b'); h.click('b');
  assert.equal(field.value, 'Updated text');
  field.value = 'Next edit';
  field.dispatchEvent(new h.browser.Event('input', { bubbles: true }));
  editor.querySelector('[data-resource-editor-save]').click();
  await h.flush();
  assert.deepEqual(h.catalogWrites[1], { kind: 'thought', resourceId: 'resource-b', title: 'Next edit', version: 2 });
  assert.equal(h.writes.length, 0);
});

test('real editor: unavailable source preserves the draft without a connection prompt or automatic retry', async (t) => {
  const h = await mountCanvas(t, { updateResource: async () => {
    throw Object.assign(new Error('Resource sources are temporarily unavailable.'), { status: 503 });
  } });
  h.click('b'); h.click('b');
  await h.flush();
  const editor = h.root.querySelector('[data-resource-editor-backdrop]');
  editor.querySelector('.thought-kind-picker__trigger').click();
  editor.querySelector('[data-thought-kind="question"]').click();
  editor.querySelector('[data-resource-editor-save]').click();
  await h.flush();
  assert.equal(editor.hidden, false);
  assert.equal(editor.querySelector('[data-thought-kind="question"]').getAttribute('aria-selected'), 'true');
  assert.equal(editor.querySelector('[data-resource-editor-save]').disabled, false);
  assert.equal(editor.querySelector('.thought-kind-picker__trigger').disabled, false);
  assert.equal(editor.querySelector('[data-resource-editor-connection]'), null);
  assert.match(editor.querySelector('[data-resource-editor-error]').textContent, /temporarily unavailable/);
  assert.equal(h.card('b').dataset.knowledgeKind, 'thought');
  assert.equal(h.catalogWrites.length, 1);
});

for (const knowledgeKind of THOUGHT_KINDS) {
  test(`real app: hydrated ${knowledgeKind} keeps subtype and card controls through selection and drag`, async (t) => {
    const h = await mountCanvas(t, { knowledgeKind, free: true });
    const wrapper = h.card('b');
    const article = wrapper.querySelector('article');
    assert.equal(wrapper.dataset.knowledgeKind, knowledgeKind);
    assert.equal(article.dataset.knowledgeKind, knowledgeKind);
    assert.ok(wrapper.querySelector('.connection-handle'));
    assert.ok(wrapper.querySelector('.canvas-card-remove'));
    h.click('b');
    assert.deepEqual(h.selected(), ['b']);
    h.pointer('pointerdown', article.querySelector('.thought-card__icon'));
    h.pointer('pointermove', h.viewport, { clientX: 25, clientY: 15 });
    await h.flush();
    assert.equal(h.card('b').style.transform, 'translate3d(525px, 215px, 0)');
    assert.equal(h.writes.length, 0);
    h.pointer('pointerup');
    await h.flush();
    assert.equal(h.writes.length, 1);
    assert.equal(h.writes[0].changes.length, 1);
    assert.equal(h.card('b').querySelector('article').dataset.knowledgeKind, knowledgeKind);
  });
}

test('real app: marquee selects, selected DOM cards move together and persist on drop only', async (t) => {
  const h = await mountCanvas(t, { free: true });
  const status = h.root.querySelector('[data-canvas-selection-status]');
  h.pointer('pointerdown');
  h.pointer('pointermove', h.viewport, { clientX: 550, clientY: 230 });
  assert.deepEqual(h.selected(), ['a', 'b']);
  assert.equal(status.textContent, '0 selected');
  assert.equal(h.marquee.hidden, false);
  assert.equal(h.marquee.style.width, '550px');
  h.pointer('pointerup');
  assert.equal(h.marquee.hidden, true);
  assert.equal(status.textContent, '2 selected');

  h.pointer('pointerdown', h.card('a').querySelector('.canvas-card'));
  h.pointer('pointermove', h.viewport, { clientX: 20, clientY: 10 });
  await h.flush();
  assert.equal(h.card('a').style.transform, 'translate3d(120px, 210px, 0)');
  assert.equal(h.card('b').style.transform, 'translate3d(520px, 210px, 0)');
  assert.equal(h.writes.length, 0);
  h.pointer('pointerup');
  await h.flush();
  assert.equal(h.writes.length, 1);
  assert.equal(h.writes[0].changes.length, 2);
  assert.deepEqual(h.selected(), ['a', 'b']);
});

test('real app: Escape restores marquee and drag; Ctrl+A excludes invisible context anchors', async (t) => {
  const h = await mountCanvas(t);
  h.click('a');
  h.pointer('pointerdown');
  h.pointer('pointermove', h.viewport, { clientX: 50, clientY: 50 });
  assert.deepEqual(h.selected(), []);
  h.key('Escape');
  assert.deepEqual(h.selected(), ['a']);
  assert.equal(h.marquee.hidden, true);
  h.pointer('pointerup');

  h.pointer('pointerdown', h.card('b').querySelector('.canvas-card'));
  h.pointer('pointermove', h.viewport, { clientX: 20 });
  h.key('Escape');
  h.pointer('pointerup');
  await h.flush();
  assert.equal(h.card('b').style.transform, 'translate3d(500px, 200px, 0)');
  assert.deepEqual(h.selected(), ['a']);
  assert.equal(h.writes.length, 0);
  h.key('Escape');
  assert.deepEqual(h.selected(), []);
  h.key('KeyA', { ctrlKey: true });
  assert.deepEqual(h.selected(), ['a', 'b']);
});

test('real app: single selection keeps card controls; Shift selection cannot open the editor', async (t) => {
  const h = await mountCanvas(t);
  h.click('a');
  assert.equal(h.root.classList.contains('is-canvas-multiselection-active'), false);
  const remove = h.card('a').querySelector('.canvas-card-remove');
  remove.focus();
  assert.notEqual(h.browser.getComputedStyle(remove).pointerEvents, 'none');
  h.click('a', { shiftKey: true });
  assert.deepEqual(h.selected(), []);
  assert.equal(h.root.querySelector('[data-resource-editor-backdrop]').hidden, true);
  h.click('a');
  assert.equal(h.root.querySelector('[data-resource-editor-backdrop]').hidden, true);
  h.click('a');
  assert.equal(h.root.querySelector('[data-resource-editor-backdrop]').hidden, false);
  const input = h.root.querySelector('[data-resource-editor-input]');
  assert.equal(h.key('KeyA', { ctrlKey: true }, input).defaultPrevented, false);
  assert.deepEqual(h.selected(), ['a']);
  h.key('Escape');
  h.click('b', { shiftKey: true });
  assert.equal(h.root.classList.contains('is-canvas-multiselection-active'), true);
  remove.focus();
  assert.equal(h.browser.getComputedStyle(remove).pointerEvents, 'none');
});

test('real app: Space pans over cards and Escape rolls back the camera', async (t) => {
  const h = await mountCanvas(t);
  h.viewport.focus();
  const initialCamera = h.world.style.transform;
  h.key('Space');
  h.pointer('pointerdown', h.card('a').querySelector('.canvas-card'));
  h.pointer('pointermove', h.viewport, { clientX: 40, clientY: 30 });
  assert.notEqual(h.world.style.transform, initialCamera);
  assert.deepEqual(h.selected(), []);
  h.key('Escape');
  h.pointer('pointerup');
  assert.equal(h.world.style.transform, initialCamera);
  assert.equal(h.writes.length, 0);
  h.browser.document.dispatchEvent(new h.browser.KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
  assert.equal(h.viewport.classList.contains('is-pan-ready'), false);
});

test('real app: switching workspace cancels pending layout changes before replacing the view', async (t) => {
  const h = await mountCanvas(t);
  h.pointer('pointerdown', h.card('a').querySelector('.canvas-card'));
  h.pointer('pointermove', h.viewport, { clientX: 40 });
  h.card('a').querySelector('[data-card-open]').click();
  h.pointer('pointerup');
  await h.flush();
  assert.equal(h.writes.length, 0);
  assert.deepEqual(h.selected(), []);
  assert.equal(h.root.querySelector('[data-dependencies]').hidden, false);
  assert.equal(h.browser.location.search, '?view=dependencies&action=resource-a');
  assert.equal(h.key('KeyA', { ctrlKey: true }).defaultPrevented, false);
});

for (const menuTiming of ['before movement', 'after pointerup']) {
  for (const surface of ['background', 'card']) {
    test(`real app: right pan from ${surface} survives contextmenu ${menuTiming}`, async (t) => {
      const h = await mountCanvas(t);
      h.click('a');
      const initialCamera = h.world.style.transform;
      const cardTransform = h.card('b').style.transform;
      const target = surface === 'card' ? h.card('b').querySelector('.canvas-card') : h.viewport;
      h.pointer('pointerdown', target, { button: 2 });
      if (menuTiming === 'before movement') assert.equal(h.contextMenu(target).defaultPrevented, true);
      h.pointer('pointermove', h.viewport, { clientX: 5 });
      assert.equal(h.world.style.transform, initialCamera);
      h.pointer('pointermove', h.viewport, { clientX: 40, clientY: 30 });
      assert.equal(h.world.style.transform, 'translate3d(40px, 30px, 0) scale(1)');
      assert.deepEqual(h.selected(), ['a']);
      assert.equal(h.card('b').style.transform, cardTransform);
      assert.equal(h.marquee.hidden, true);
      assert.equal(h.root.querySelector('[data-resource-editor-backdrop]').hidden, true);
      h.pointer('pointerup', h.viewport, { button: 2 });
      if (menuTiming === 'after pointerup') assert.equal(h.contextMenu(target).defaultPrevented, true);
      await h.flush();
      assert.equal(h.writes.length, 0);
      assert.deepEqual(JSON.parse(h.browser.localStorage.getItem('actions:canvas-camera:v1:test')), {
        x: 40, y: 30, scale: 1,
      });
      h.pointer('pointerdown', target, { button: 2 });
      h.pointer('pointerup', target, { button: 2 });
      assert.equal(h.contextMenu(target).defaultPrevented, true);
    });
  }

  test(`real app: Escape rolls back right pan with contextmenu ${menuTiming}`, async (t) => {
    const h = await mountCanvas(t);
    h.pointer('pointerdown', h.viewport, { button: 2 });
    if (menuTiming === 'before movement') assert.equal(h.contextMenu().defaultPrevented, true);
    h.pointer('pointermove', h.viewport, { clientX: 40, clientY: 30 });
    assert.equal(h.world.style.transform, 'translate3d(40px, 30px, 0) scale(1)');
    h.key('Escape');
    h.pointer('pointerup', h.viewport, { button: 2 });
    if (menuTiming === 'after pointerup') assert.equal(h.contextMenu().defaultPrevented, true);
    assert.equal(h.world.style.transform, 'translate3d(0px, 0px, 0) scale(1)');
    assert.equal(h.browser.localStorage.getItem('actions:canvas-camera:v1:test'), null);
    h.pointer('pointerdown');
    h.pointer('pointermove', h.viewport, { clientX: 550, clientY: 230 });
    h.pointer('pointerup');
    assert.deepEqual(h.selected(), ['a', 'b']);
    assert.equal(h.marquee.hidden, true);
    assert.equal(h.writes.length, 0);
  });
}

test('real app: right-pan menu interception excludes outside UI and editable controls', async (t) => {
  const h = await mountCanvas(t);
  const outside = h.root.querySelector('[data-resource-editor-input]');
  assert.equal(h.viewport.contains(outside), false);
  h.pointer('pointerdown', h.viewport, { button: 2 });
  assert.equal(h.contextMenu(outside).defaultPrevented, false);
  h.pointer('pointermove', h.viewport, { clientX: 40, clientY: 30 });
  h.pointer('pointerup', h.viewport, { button: 2 });
  assert.equal(h.contextMenu(outside).defaultPrevented, false);
  assert.equal(h.contextMenu().defaultPrevented, true);
  const camera = h.world.style.transform;
  const input = h.browser.document.createElement('input');
  h.viewport.append(input);
  for (const control of [input, h.card('a').querySelector('[data-card-open]'), outside]) {
    h.pointer('pointerdown', control, { button: 2 });
    assert.equal(h.contextMenu(control).defaultPrevented, false);
    h.pointer('pointermove', control, { clientX: 90 });
    h.pointer('pointerup', control, { button: 2 });
    assert.equal(h.contextMenu(control).defaultPrevented, false);
    assert.equal(h.world.style.transform, camera);
  }
  assert.equal(h.writes.length, 0);
});
