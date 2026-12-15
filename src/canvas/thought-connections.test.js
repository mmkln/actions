import assert from 'node:assert/strict';
import test from 'node:test';
import { applyThoughtConnection, projectThoughtConnections } from './thought-connections.js';
import { normalizeConnection } from './connections.js';
import {
  completeResourceHydration, createResourceHydrationState, getHydratedResource, upsertHydratedResource,
} from '../domain/resource-hydration-state.js';

const source = { kind: 'thought', id: 'a', resource_id: 'first' };
const target = { kind: 'thought', id: 'b', resource_id: 'second' };
const action = { kind: 'action', id: 'c', resource_id: 'second' };
const items = [source, target, action];
const resource = {
  kind: 'thought', resource_id: 'first', version: 3, connections: [
    { id: 'one', target_id: 'second', kind: 'related', spacing: 'tight' },
    { id: 'two', target_id: 'outside', kind: 'related', spacing: 'normal' },
  ],
};
const lookup = item => item === source ? resource : null;

test('projects only visible thought pairs, including after removal and undo', () => {
  const edges = projectThoughtConnections([], items, lookup);
  assert.equal(edges.length, 1);
  assert.deepEqual(edges[0], {
    id: 'thought:one', sourceId: 'a', targetId: 'b', spacing: 'tight',
    origin: 'flying-thoughts', position: 0, kind: 'related',
  });
  const hidden = projectThoughtConnections(edges, [source, action], lookup);
  assert.deepEqual(hidden, []);
  assert.deepEqual(projectThoughtConnections(hidden, items, lookup), edges);
});

test('legacy pair shadows the shared edge and keeps its identity; reverse link is independent', () => {
  const local = normalizeConnection({ id: 'old', sourceId: 'a', targetId: 'b' });
  const reverse = normalizeConnection({ id: 'reverse', sourceId: 'b', targetId: 'a' });
  assert.deepEqual(projectThoughtConnections([local, reverse], items, lookup), [local, reverse]);
  assert.equal(projectThoughtConnections([reverse], items, lookup)[1].origin, 'flying-thoughts');
});

test('commits change just one edge and survive stale resolves and text-only responses', () => {
  const removed = applyThoughtConnection(resource, 'second', { source_version: 4, connection: null });
  assert.deepEqual(removed.connections, [resource.connections[1]]);
  const added = applyThoughtConnection(removed, 'second', {
    source_version: 5, connection: { id: 'three', kind: 'related', spacing: 'normal' },
  });
  let state = upsertHydratedResource(createResourceHydrationState(), added);
  state = completeResourceHydration(state, [source], { results: [resource] });
  state = upsertHydratedResource(state, { kind: 'thought', resource_id: 'first', version: 6, title: 'Edited' });
  assert.deepEqual(getHydratedResource(state, 'thought', 'first').connections, [
    resource.connections[1], { ...resource.connections[0], id: 'three', spacing: 'normal' },
  ]);
});
