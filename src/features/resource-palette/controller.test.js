import assert from 'node:assert/strict';
import test from 'node:test';

import { createResourcePalette } from './controller.js';
import { RESOURCE_PALETTE_SCREENS } from './state.js';

function nextTurn() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function fakeViewFactory(record) {
  return (_host, handlers) => {
    record.handlers = handlers;
    return {
      render(model) {
        record.model = model;
      },
      focusSearch() {},
      focusFirstType() {},
      focusLauncher() {},
      scrollSelectedIntoView() {},
      setSelectedCommand() {},
      readScrollTop: () => 0,
      destroy() {},
    };
  };
}

test('controller preserves existing searches and consumes only created drafts', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: globalThis,
  });

  const existing = {
    kind: 'action',
    resource_id: 'existing-action',
    title: 'Customer activation',
    detail: 'Action',
  };
  const created = {
    kind: 'action',
    resource_id: 'created-action',
    title: 'Interview five customers',
    detail: 'Action',
  };
  const placed = [];
  let searchCalls = 0;
  const record = {};
  const palette = createResourcePalette({
    host: null,
    catalogApi: {
      async search({ query }) {
        searchCalls += 1;
        return { results: query ? [existing] : [] };
      },
      async create() {
        return { resource: created };
      },
    },
    getContext: () => ({
      key: 'board',
      isAdded: () => false,
      place: async (resource) => { placed.push(resource); },
    }),
    createView: fakeViewFactory(record),
    debounceMs: 0,
  });

  try {
    palette.setDisabled(false);
    palette.open();
    record.handlers.onQuery(existing.title);
    await nextTurn();
    await nextTurn();

    record.handlers.onActivate('action:existing-action');
    await nextTurn();

    assert.equal(record.model.query, existing.title);
    assert.deepEqual(placed, [existing]);

    palette.close();
    const callsBeforeClear = searchCalls;
    record.handlers.onClearLauncher();
    await nextTurn();
    assert.equal(record.model.query, '');
    assert.equal(record.model.open, false);
    assert.equal(searchCalls, callsBeforeClear);

    palette.open();
    record.handlers.onQuery(created.title);
    await nextTurn();
    await nextTurn();
    record.handlers.onActivate('choose-type');
    assert.equal(record.model.screen, RESOURCE_PALETTE_SCREENS.CHOOSE_TYPE);

    record.handlers.onCreate('action');
    await nextTurn();
    await nextTurn();

    assert.equal(record.model.query, '');
    assert.deepEqual(placed, [existing, created]);
  } finally {
    palette.destroy();
    if (previousWindow) {
      Object.defineProperty(globalThis, 'window', previousWindow);
    } else {
      delete globalThis.window;
    }
  }
});
