import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';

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
    view.render(renderModel());

    const launcherShortcut = host.querySelector('[data-resource-palette-shortcut]');
    const launcherClear = host.querySelector('[data-resource-palette-launcher-clear]');
    assert.equal(launcherShortcut.hidden, true);
    assert.equal(launcherClear.hidden, false);
    launcherClear.click();
    assert.equal(calls.at(-1), 'clear-launcher');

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
