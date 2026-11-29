import assert from 'node:assert/strict';
import test from 'node:test';

import {
  beginResourceHydration,
  completeResourceHydration,
  createResourceHydrationState,
  failResourceHydration,
  getHydratedResource,
  isResourceHydrating,
  removeHydratedResource,
  upsertHydratedResource,
} from './resource-hydration-state.js';

const task = Object.freeze({
  kind: 'task',
  resource_id: 'task-1',
  title: 'Existing task',
});
const thoughtReference = Object.freeze({
  kind: 'thought',
  resource_id: 'thought-1',
});
const taskReference = Object.freeze({
  kind: task.kind,
  resource_id: task.resource_id,
});

test('hydrates only resources that are not already cached', () => {
  const cached = upsertHydratedResource(createResourceHydrationState(), task);
  const loading = beginResourceHydration(cached, [taskReference, thoughtReference]);

  assert.equal(isResourceHydrating(loading, 'task', 'task-1'), false);
  assert.equal(isResourceHydrating(loading, 'thought', 'thought-1'), true);
  assert.equal(getHydratedResource(loading, 'task', 'task-1'), task);
});

test('drops cached resources that are no longer referenced by the canvas', () => {
  const cached = upsertHydratedResource(createResourceHydrationState(), task);
  const loading = beginResourceHydration(cached, [thoughtReference]);

  assert.equal(getHydratedResource(loading, 'task', 'task-1'), null);
});

test('reconciles a successful response with the current references', () => {
  const staleTask = { ...task, title: 'Stale title' };
  const loading = beginResourceHydration(
    upsertHydratedResource(createResourceHydrationState(), staleTask),
    [taskReference, thoughtReference],
  );
  const thought = { ...thoughtReference, title: 'New thought' };
  const completed = completeResourceHydration(
    loading,
    [taskReference, thoughtReference],
    { results: [task, thought], unavailable_sources: [] },
  );

  assert.equal(getHydratedResource(completed, 'task', 'task-1'), task);
  assert.equal(getHydratedResource(completed, 'thought', 'thought-1'), thought);
  assert.equal(completed.pendingKeys.size, 0);
});

test('keeps stale data when one source is temporarily unavailable', () => {
  const cached = upsertHydratedResource(createResourceHydrationState(), task);
  const loading = beginResourceHydration(cached, [taskReference]);
  const completed = completeResourceHydration(loading, [taskReference], {
    results: [],
    unavailable_sources: ['majom'],
  });

  assert.equal(getHydratedResource(completed, 'task', 'task-1'), task);
});

test('removes stale data omitted by an available source', () => {
  const cached = upsertHydratedResource(createResourceHydrationState(), task);
  const loading = beginResourceHydration(cached, [taskReference]);
  const completed = completeResourceHydration(loading, [taskReference], {
    results: [],
    unavailable_sources: [],
  });

  assert.equal(getHydratedResource(completed, 'task', 'task-1'), null);
});

test('keeps cached data when the complete hydration request fails', () => {
  const cached = upsertHydratedResource(createResourceHydrationState(), task);
  const loading = beginResourceHydration(cached, [taskReference, thoughtReference]);
  const failed = failResourceHydration(loading);

  assert.equal(getHydratedResource(failed, 'task', 'task-1'), task);
  assert.equal(getHydratedResource(failed, 'thought', 'thought-1'), null);
  assert.equal(failed.pendingKeys.size, 0);
});

test('upserts and removes one resource without mutating prior state', () => {
  const initial = createResourceHydrationState();
  const added = upsertHydratedResource(initial, task);
  const removed = removeHydratedResource(added, task.kind, task.resource_id);

  assert.equal(getHydratedResource(initial, 'task', 'task-1'), null);
  assert.equal(getHydratedResource(added, 'task', 'task-1'), task);
  assert.equal(getHydratedResource(removed, 'task', 'task-1'), null);
});
