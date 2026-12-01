import assert from 'node:assert/strict';
import test from 'node:test';

import {
  RESOURCE_PALETTE_SCREENS,
  RESOURCE_PLACEMENT_INTENTS,
  beginResourceCreation,
  beginResourcePlacement,
  changeResourceFilter,
  changeResourceQuery,
  chooseResourceKind,
  closeResourcePalette,
  completeResourcePalettePlacement,
  createResourcePaletteState,
  failResourceAction,
  finishResourceSearch,
  openResourcePalette,
  returnFromResourceCreation,
} from './state.js';

test('opening and closing preserves the search session but returns to search', () => {
  const queried = changeResourceQuery(
    createResourcePaletteState(),
    'customer activation',
  );
  const searched = finishResourceSearch(
    queried,
    queried.search.requestId,
    { results: [{ kind: 'action', resource_id: 'action-1' }] },
    100,
  );
  const choosing = beginResourceCreation(
    openResourcePalette(searched, 'board'),
  );

  const closed = closeResourcePalette(choosing);

  assert.equal(closed.open, false);
  assert.equal(closed.screen, RESOURCE_PALETTE_SCREENS.SEARCH);
  assert.equal(closed.query, 'customer activation');
  assert.deepEqual(closed.search.results, searched.search.results);
  assert.equal(closed.activeFilter, 'all');
});

test('placing an existing resource keeps query, filter, results, and scroll', () => {
  const queried = changeResourceQuery(
    createResourcePaletteState(),
    'activation',
  );
  const filtered = changeResourceFilter(queried, 'actions');
  const searched = finishResourceSearch(
    filtered,
    filtered.search.requestId,
    { results: [{ kind: 'action', resource_id: 'action-1' }] },
  );
  const pending = beginResourcePlacement(
    { ...searched, scrollTop: 96 },
    'action:action-1',
  );

  const completed = completeResourcePalettePlacement(
    pending,
    RESOURCE_PLACEMENT_INTENTS.EXISTING,
    'action:action-1',
  );

  assert.equal(completed.query, 'activation');
  assert.equal(completed.activeFilter, 'actions');
  assert.equal(completed.scrollTop, 96);
  assert.deepEqual(completed.search.results, searched.search.results);
  assert.equal(completed.placement.pendingKey, null);
  assert.equal(completed.placement.recentKey, 'action:action-1');
});

test('creating a resource consumes the draft only after placement succeeds', () => {
  const queried = changeResourceQuery(
    createResourcePaletteState(),
    'interview five customers',
  );
  const creating = chooseResourceKind(beginResourceCreation(queried), 'action');

  const completed = completeResourcePalettePlacement(
    creating,
    RESOURCE_PLACEMENT_INTENTS.CREATED,
    'action:action-2',
  );

  assert.equal(completed.query, '');
  assert.equal(completed.screen, RESOURCE_PALETTE_SCREENS.SEARCH);
  assert.equal(completed.creation.status, 'idle');
  assert.equal(completed.search.results.length, 0);
  assert.equal(completed.search.status, 'debouncing');
});

test('a created resource remains retryable when placement fails', () => {
  const resource = {
    kind: 'action',
    resource_id: 'action-3',
    title: 'Retry me',
  };
  const state = chooseResourceKind(
    beginResourceCreation(
      changeResourceQuery(createResourcePaletteState(), resource.title),
    ),
    resource.kind,
  );

  const failed = failResourceAction(
    state,
    new Error('Could not place'),
    { resource },
  );

  assert.equal(failed.query, resource.title);
  assert.equal(failed.screen, RESOURCE_PALETTE_SCREENS.SEARCH);
  assert.equal(failed.selectedCommandKey, 'action:action-3');
  assert.deepEqual(failed.search.results, [resource]);
});

test('back from type selection keeps the current draft', () => {
  const queried = changeResourceQuery(createResourcePaletteState(), 'draft');
  const searching = returnFromResourceCreation(beginResourceCreation(queried));

  assert.equal(searching.screen, RESOURCE_PALETTE_SCREENS.SEARCH);
  assert.equal(searching.query, 'draft');
});
