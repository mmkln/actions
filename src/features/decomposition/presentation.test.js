import assert from 'node:assert/strict';
import test from 'node:test';

import { ConnectionKind } from '../../canvas/connections.js';
import { buildDecompositionPresentation } from './presentation.js';

test('builds a decomposition-only projection and layout', () => {
  const root = { id: 'root', kind: 'action' };
  const child = { id: 'child', kind: 'action' };
  const unrelated = { id: 'other', kind: 'action' };
  const presentation = buildDecompositionPresentation({
    items: [root, child, unrelated],
    connections: [{
      id: 'relation',
      sourceId: 'root',
      targetId: 'child',
      kind: ConnectionKind.DECOMPOSES,
      position: 0,
    }],
    rootItemId: 'root',
  });

  assert.deepEqual(presentation.items, [root, child]);
  assert.deepEqual(presentation.childIds, ['child']);
  assert.equal(presentation.rootId, 'root');
  assert.ok(presentation.positions.has('root'));
  assert.ok(presentation.positions.has('child'));
  assert.ok(presentation.addStep);
});
