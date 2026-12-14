import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { icon } from '../../ui/icons.js';

import { createResourcePaletteView } from './view.js';
import { RESOURCE_PALETTE_SCREENS } from './state.js';

const DOM_GLOBALS = ['window', 'document', 'navigator', 'Element', 'AbortController'];

function installBrowserGlobals(browser) {
  const descriptors = new Map(
    DOM_GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  const values = {
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    Element: browser.Element,
    AbortController: browser.AbortController,
  };
  DOM_GLOBALS.forEach((name) => {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value: values[name],
    });
  });
  return () => {
    DOM_GLOBALS.forEach((name) => {
      const descriptor = descriptors.get(name);
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    });
  };
}

function renderModel(overrides = {}) {
  return {
    open: true,
    screen: RESOURCE_PALETTE_SCREENS.SEARCH,
    disabled: false,
    busy: false,
    query: 'customer activation',
    activeFilter: 'all',
    statusText: '',
    results: [],
    selectedCommandKey: 'choose-type',
    pendingKey: null,
    recentKey: null,
    scrollTop: 0,
    canCreate: true,
    creationOptions: [],
    selectedKind: null,
    actionError: null,
    showFilters: true,
    addedLabel: 'Added',
    placeLabel: (resource) => `Place ${resource.title}`,
    primaryLabel: 'Choose type',
    isAdded: () => false,
    ...overrides,
  };
}

test('clear, close, Enter, and Escape are distinct interactions', () => {
  const browser = new Window({ url: 'http://localhost/' });
  const restoreBrowserGlobals = installBrowserGlobals(browser);

  const calls = [];
  const host = document.createElement('div');
  document.body.append(host);
  let view;
  view = createResourcePaletteView(host, {
    onOpen: () => calls.push('open'),
    onClose: () => calls.push('close'),
    onClearLauncher: () => calls.push('clear-launcher'),
    onEscape: () => calls.push('escape'),
    onBack: () => calls.push('back'),
    onQuery: (query) => calls.push(['query', query]),
    onFilter: () => {},
    onScroll: () => {},
    onSelect: (key) => {
      calls.push(['select', key]);
      view.setSelectedCommand(key);
    },
    onMove: () => {},
    onActivate: (key) => calls.push(['activate', key]),
    onCreate: () => {},
  });

  try {
    view.render(renderModel({ open: false }));

    const launcherShortcut = host.querySelector('[data-resource-palette-shortcut]');
    const launcherClear = host.querySelector('[data-resource-palette-launcher-clear]');
    assert.equal(launcherShortcut.hidden, true);
    assert.equal(launcherClear.hidden, false);
    launcherClear.click();
    assert.equal(calls.at(-1), 'clear-launcher');

    view.render(renderModel());
    host.querySelector('[data-resource-palette-clear]').click();
    assert.deepEqual(calls.at(-1), ['query', '']);

    view.render(renderModel({ query: '' }));
    assert.equal(launcherShortcut.hidden, false);
    assert.equal(launcherClear.hidden, true);
    view.render(renderModel());

    host.querySelector('[data-resource-palette-close]').click();
    assert.equal(calls.at(-1), 'close');

    const input = host.querySelector('[data-resource-palette-input]');
    input.dispatchEvent(new browser.KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    }));
    assert.deepEqual(calls.at(-1), ['activate', undefined]);

    input.dispatchEvent(new browser.KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    }));
    assert.equal(calls.at(-1), 'escape');

    view.render(renderModel({
      results: [{
        kind: 'action',
        resource_id: 'action-1',
        title: 'Customer activation',
        detail: 'Action',
      }],
      selectedCommandKey: 'action:action-1',
    }));
    const resultButton = host.querySelector('[data-resource-command-key="action:action-1"]');
    resultButton.dispatchEvent(new browser.PointerEvent('pointerover', { bubbles: true }));
    assert.equal(
      host.querySelector('[data-resource-command-key="action:action-1"]'),
      resultButton,
    );
    resultButton.click();
    assert.deepEqual(calls.at(-1), ['activate', 'action:action-1']);

    assert.equal(input.getAttribute('role'), 'combobox');
    assert.equal(
      host.querySelector('[data-resource-palette-results]').getAttribute('role'),
      'listbox',
    );
  } finally {
    view.destroy();
    browser.close();
    restoreBrowserGlobals();
  }
});

function setupView(t) {
  const browser = new Window({ url: 'http://localhost/' });
  const restoreBrowserGlobals = installBrowserGlobals(browser);
  const host = document.createElement('div');
  document.body.append(host);
  const calls = [];
  const handlers = Object.fromEntries([
    'onOpen', 'onClose', 'onClearLauncher', 'onEscape', 'onBack',
    'onQuery', 'onFilter', 'onScroll', 'onSelect', 'onMove', 'onActivate', 'onCreate',
  ].map((name) => [name, (...args) => calls.push([name, ...args])]));
  const view = createResourcePaletteView(host, handlers);
  t.after(() => {
    view.destroy();
    browser.close();
    restoreBrowserGlobals();
  });
  return { browser, host, view, calls };
}

test('search distinguishes thought subtypes and preserves unknown source details', (t) => {
  const { host, view } = setupView(t);
  const kinds = ['conclusion', 'decision', 'future_kind'];
  view.render(renderModel({
    results: kinds.map(kind => ({
      kind: 'thought', resource_id: kind, title: 'Same title', knowledge_kind: kind, detail: kind,
    })),
  }));
  for (const [kind, label, iconName] of [['conclusion', 'Conclusion', 'fileCheck'], ['decision', 'Decision', 'signpost']]) {
    const option = host.querySelector(`[data-resource-command-key="thought:${kind}"]`);
    assert.equal(option.querySelector('small').textContent, label);
    assert.equal(option.getAttribute('aria-description'), label);
    const expected = document.createElement('span');
    expected.innerHTML = icon(iconName);
    assert.equal(option.querySelector('.resource-search-popover__result-icon').innerHTML, expected.innerHTML);
  }
  assert.equal(host.querySelector('[data-resource-command-key="thought:future_kind"] small').textContent, 'future_kind');
});

test('one persistent bottom input is shared by search and type selection', (t) => {
  const { host, view } = setupView(t);
  const shell = host.querySelector('[data-resource-palette-launcher-shell]');
  const surface = host.querySelector('.resource-palette-dialog__surface');
  const bar = host.querySelector('[data-resource-palette-searchbar]');
  const input = host.querySelector('[data-resource-palette-input]');
  const search = host.querySelector('[data-resource-palette-search-screen]');
  const types = host.querySelector('[data-resource-palette-type-screen]');
  const shortcuts = host.querySelector('[data-resource-palette-shortcuts]');
  const typeShortcuts = host.querySelector('[data-resource-palette-type-shortcuts]');
  const clear = host.querySelector('[data-resource-palette-clear]');
  const options = [{ kind: 'action', canCreate: true }];

  view.render(renderModel({ open: false }));
  assert.equal(shell.classList.contains('is-concealed'), false);
  assert.equal(shell.inert, false);
  view.render(renderModel());
  assert.equal(shell.classList.contains('is-concealed'), true);
  assert.equal(shell.inert, true);
  assert.equal(surface.lastElementChild, bar);
  assert.equal(bar.querySelector('[data-resource-palette-close]'), null);
  assert.equal(bar.contains(shortcuts), true);
  assert.equal(input.readOnly, false);
  assert.equal(input.getAttribute('aria-expanded'), 'true');

  view.render(renderModel({
    screen: RESOURCE_PALETTE_SCREENS.CHOOSE_TYPE,
    creationOptions: options,
    results: [{ kind: 'action', resource_id: 'a', title: 'A', detail: 'Action' }],
    selectedCommandKey: 'action:a',
  }));
  assert.equal(host.querySelectorAll('input').length, 1);
  assert.equal(host.querySelector('[data-resource-palette-input]'), input);
  assert.equal(bar.hidden, false);
  assert.equal(input.value, 'customer activation');
  assert.equal(input.readOnly, true);
  assert.equal(input.tabIndex, -1);
  assert.equal(input.getAttribute('aria-expanded'), 'false');
  assert.equal(input.hasAttribute('aria-activedescendant'), false);
  view.setSelectedCommand('action:a');
  assert.equal(input.hasAttribute('aria-activedescendant'), false);
  assert.equal(search.hidden, true);
  assert.equal(types.hidden, false);
  assert.equal(clear.hidden, true);
  assert.equal(shortcuts.hidden, true);
  assert.equal(typeShortcuts.hidden, false);

  view.render(renderModel());
  assert.equal(input.readOnly, false);
  assert.equal(input.tabIndex, 0);
  assert.equal(shortcuts.hidden, false);
  assert.equal(typeShortcuts.hidden, true);
  view.render(renderModel({ open: false }));
  assert.equal(shell.classList.contains('is-concealed'), false);
  assert.equal(shell.inert, false);
  assert.equal(input.getAttribute('aria-expanded'), 'false');
});

test('type selection, busy inputs and IME composition cannot activate search commands', (t) => {
  const { browser, host, view, calls } = setupView(t);
  const input = host.querySelector('[data-resource-palette-input]');
  const key = (value, extra = {}) => input.dispatchEvent(new browser.KeyboardEvent('keydown', {
    key: value, bubbles: true, cancelable: true, ...extra,
  }));

  view.render(renderModel({ screen: RESOURCE_PALETTE_SCREENS.CHOOSE_TYPE }));
  key('ArrowDown');
  key('Enter');
  input.dispatchEvent(new browser.Event('input', { bubbles: true }));
  assert.deepEqual(calls, []);
  key('Escape');
  assert.deepEqual(calls, [['onEscape']]);

  calls.length = 0;
  view.render(renderModel({ busy: true }));
  key('Enter');
  key('ArrowUp');
  assert.deepEqual(calls, []);
  view.render(renderModel());
  key('Enter', { isComposing: true });
  key('Escape', { isComposing: true });
  assert.deepEqual(calls, []);
  key('Enter');
  assert.deepEqual(calls, [['onActivate']]);
});

test('deferred focus respects the current screen and does not steal focus after close', async (t) => {
  const { browser, host, view } = setupView(t);
  const input = host.querySelector('[data-resource-palette-input]');
  const launcher = host.querySelector('[data-resource-palette-launcher]');
  const waitForFrame = () => browser.happyDOM.whenAsyncComplete();

  view.render(renderModel());
  view.focusSearch();
  await waitForFrame();
  assert.equal(document.activeElement, input);

  view.render(renderModel({
    screen: RESOURCE_PALETTE_SCREENS.CHOOSE_TYPE,
    creationOptions: [{ kind: 'thought', canCreate: true }],
  }));
  view.focusFirstType();
  await waitForFrame();
  assert.equal(document.activeElement, host.querySelector('[data-resource-create-kind="thought"]'));

  view.render(renderModel());
  view.focusSearch();
  view.render(renderModel({ open: false }));
  view.focusLauncher();
  await waitForFrame();
  assert.equal(document.activeElement, launcher);

  view.focusLauncher();
  view.render(renderModel());
  view.focusSearch();
  await waitForFrame();
  assert.equal(document.activeElement, input);
});

test('keyboard scrolling affects only the result list, never the dialog or create row', async (t) => {
  const { browser, host, view } = setupView(t);
  view.render(renderModel({
    results: [{ kind: 'action', resource_id: 'a', title: 'A', detail: 'Action' }],
    selectedCommandKey: 'action:a',
  }));
  const results = host.querySelector('[data-resource-palette-results]');
  const option = results.querySelector('[role="option"]');
  const dialog = host.querySelector('dialog');
  results.getBoundingClientRect = () => ({ top: 100, bottom: 300 });
  option.getBoundingClientRect = () => ({ top: 280, bottom: 340 });
  view.scrollSelectedIntoView();
  await browser.happyDOM.whenAsyncComplete();
  assert.equal(results.scrollTop, 40);
  assert.equal(dialog.scrollTop, 0);

  view.setSelectedCommand('choose-type');
  view.scrollSelectedIntoView();
  await browser.happyDOM.whenAsyncComplete();
  assert.equal(results.scrollTop, 40);
  assert.equal(dialog.scrollTop, 0);
});

test('the palette does not steal Ctrl+K while its launcher is disabled', () => {
  const browser = new Window({ url: 'http://localhost/' });
  const restoreBrowserGlobals = installBrowserGlobals(browser);

  let opens = 0;
  const host = document.createElement('div');
  document.body.append(host);
  const view = createResourcePaletteView(host, {
    onOpen: () => { opens += 1; },
    onClose: () => {},
    onClearLauncher: () => {},
    onEscape: () => {},
    onBack: () => {},
    onQuery: () => {},
    onFilter: () => {},
    onScroll: () => {},
    onSelect: () => {},
    onMove: () => {},
    onActivate: () => {},
    onCreate: () => {},
  });

  try {
    view.render(renderModel({ open: false, disabled: true }));
    const shortcut = new browser.KeyboardEvent('keydown', {
      code: 'KeyK',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(shortcut);

    assert.equal(opens, 0);
    assert.equal(shortcut.defaultPrevented, false);
  } finally {
    view.destroy();
    browser.close();
    restoreBrowserGlobals();
  }
});
