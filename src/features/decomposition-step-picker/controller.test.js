import assert from 'node:assert/strict';
import test from 'node:test';

import { createDecompositionStepPicker } from './controller.js';

function nextTurn() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function fakeViewFactory(record) {
  return (_host, handlers) => {
    record.handlers = handlers;
    return {
      destroy() {},
      focusSearch() {},
      readScrollTop: () => 0,
      render(model) { record.model = model; },
      scrollSelectedIntoView() {},
    };
  };
}

test('step picker searches Actions and creates one directly without a type screen', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: {
      clearTimeout,
      setTimeout,
    },
  });

  const record = {};
  const searchCalls = [];
  const created = [];
  const added = [];
  const picker = createDecompositionStepPicker({
    host: null,
    debounceMs: 0,
    catalogApi: {
      async search(request) {
        searchCalls.push(request);
        return { results: [] };
      },
      async create(request) {
        created.push(request);
        return {
          resource: {
            kind: 'action',
            resource_id: 'a-new',
            title: request.title,
            detail: 'Action',
          },
        };
      },
    },
    isStep: () => false,
    onAddStep: async (parentId, resource) => added.push([parentId, resource]),
    createView: fakeViewFactory(record),
  });

  try {
    picker.setDisabled(false);
    picker.open({ parentId: 'root-1' });
    await nextTurn();
    assert.deepEqual(searchCalls.at(-1).kinds, ['action']);

    record.handlers.onQuery('Launch campaign');
    await nextTurn();
    await nextTurn();
    assert.equal(record.model.createCommand.type, 'create-action');

    record.handlers.onActivate('create-action');
    await nextTurn();
    await nextTurn();

    assert.deepEqual(created, [{
      kind: 'action',
      title: 'Launch campaign',
      parent: null,
    }]);
    assert.equal(added[0][0], 'root-1');
    assert.equal(added[0][1].resource_id, 'a-new');
    assert.equal(record.model.open, true);
    assert.equal(record.model.query, '');

    picker.setDisabled(true);
    assert.equal(record.model.open, true);
    assert.equal(record.model.disabled, true);
  } finally {
    picker.destroy();
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
  }
});
