import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';

import { createDecompositionStepPickerView } from './view.js';

const DOM_GLOBALS = ['window', 'document', 'Element', 'AbortController'];

function installBrowserGlobals(browser) {
  const descriptors = new Map(
    DOM_GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  const values = {
    window: browser,
    document: browser.document,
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

test('view renders only Action results, Added state, and direct creation', () => {
  const browser = new Window({ url: 'http://localhost/' });
  const restore = installBrowserGlobals(browser);
  const host = document.createElement('div');
  document.body.append(host);
  const calls = [];
  const view = createDecompositionStepPickerView(host, {
    onActivate: (key) => calls.push(['activate', key]),
    onClear: () => calls.push('clear'),
    onClose: () => calls.push('close'),
    onMove: () => {},
    onQuery: () => {},
    onScroll: () => {},
    onSelect: () => {},
  });

  try {
    view.render({
      open: true,
      disabled: false,
      busy: false,
      query: 'launch',
      selectedKey: 'create-action',
      scrollTop: 0,
      statusText: '',
      existingCommands: [{
        key: 'action:a-1',
        resource: { kind: 'action', resource_id: 'a-1', title: 'Launch brief' },
        added: true,
        pending: false,
        recent: false,
      }],
      createCommand: {
        key: 'create-action',
        proposal: { title: 'launch' },
      },
    });

    assert.match(host.textContent, /Add step/);
    assert.match(host.textContent, /Already a step/);
    assert.match(host.textContent, /Create “launch”/);
    assert.equal(host.querySelectorAll('[data-step-command-key]').length, 2);
    assert.equal(
      host.querySelector('[data-step-command-key="action:a-1"]').disabled,
      true,
    );

    host.querySelector('[data-step-command-key="create-action"]').click();
    assert.deepEqual(calls.at(-1), ['activate', 'create-action']);
  } finally {
    view.destroy();
    browser.close();
    restore();
  }
});
