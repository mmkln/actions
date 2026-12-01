import assert from 'node:assert/strict';
import test from 'node:test';

import { ConnectionKind } from '../../canvas/connections.js';
import { createDecompositionUseCases } from './use-cases.js';

test('adds an existing action as a decomposition relation', async () => {
  const item = { id: 'child', kind: 'action' };
  const snapshot = {
    canvas: { revision: 3 },
    connections: [],
  };
  const calls = [];
  const useCases = createDecompositionUseCases({
    getSnapshot: () => snapshot,
    findItem: () => item,
    placeResource: async () => null,
    replaceRelations: async (payload) => {
      calls.push(payload);
      return { revision: 4, connections: [] };
    },
    commitRelations: ({ result }) => {
      snapshot.canvas.revision = result.revision;
    },
    setBusy: (busy) => calls.push(`busy:${busy}`),
  });

  await useCases.addStep('root', { kind: 'action', resource_id: 'resource' });

  assert.deepEqual(calls, [
    'busy:true',
    {
      sourceItemId: 'root',
      kind: ConnectionKind.DECOMPOSES,
      baseRevision: 3,
      targetItemIds: ['child'],
    },
    'busy:false',
  ]);
});

test('places a missing action before attaching it', async () => {
  const placed = { id: 'child', kind: 'action' };
  const snapshot = { canvas: { revision: 1 }, connections: [] };
  let placeCount = 0;
  const useCases = createDecompositionUseCases({
    getSnapshot: () => snapshot,
    findItem: () => null,
    placeResource: async () => {
      placeCount += 1;
      return placed;
    },
    replaceRelations: async () => ({ revision: 2, connections: [] }),
    commitRelations: () => {},
  });

  await useCases.addStep('root', { kind: 'action', resource_id: 'new' });
  assert.equal(placeCount, 1);
});

test('rejects non-action resources', async () => {
  const useCases = createDecompositionUseCases({
    getSnapshot: () => ({ canvas: { revision: 1 }, connections: [] }),
    findItem: () => null,
    placeResource: async () => null,
    replaceRelations: async () => null,
    commitRelations: () => {},
  });

  await assert.rejects(
    useCases.addStep('root', { kind: 'thought' }),
    /Only Actions/,
  );
});
