import assert from 'node:assert/strict';
import test from 'node:test';

import { buildSequencePresentation } from './presentation.js';

test('builds a sequence presentation from ordered decomposition relations', () => {
  const root = { id: 'root', kind: 'action' };
  const child = { id: 'child', kind: 'action' };
  const presentation = buildSequencePresentation({
    items: [root, child],
    connections: [{
      id: 'relation',
      sourceId: 'root',
      targetId: 'child',
      kind: 'decomposes',
      position: 0,
    }],
    rootItemId: 'root',
    getResource: () => ({ completed: false }),
  });

  assert.equal(presentation.mode, 'sequence');
  assert.equal(presentation.steps[0].state, 'current');
  assert.equal(presentation.items[0].id, 'child');
});
