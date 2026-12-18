import assert from 'node:assert/strict';
import test from 'node:test';

import { buildRenderableConnections } from './connection-render-state.js';
import { buildGeometryScene } from './geometry-scene.js';
import {
  createBoardPresentation,
  resolvePresentationConnections,
} from './presentation.js';

const items = [
  {
    id: 'source',
    kind: 'action',
    x: 0,
    y: 0,
  },
  {
    id: 'target',
    kind: 'thought',
    x: 320,
    y: 0,
  },
];

const rectangles = new Map([
  [
    'source',
    {
      id: 'source',
      x: 0,
      y: 0,
      width: 180,
      height: 80,
    },
  ],
  [
    'target',
    {
      id: 'target',
      x: 320,
      y: 0,
      width: 180,
      height: 80,
    },
  ],
]);

const presentation = createBoardPresentation({
  items,
});

function buildEdges({
  persistedConnections = [],
  editor = null,
} = {}) {
  const boardConnections = buildRenderableConnections(
    persistedConnections,
    editor,
  );
  const connections = resolvePresentationConnections(
    presentation,
    boardConnections,
  );

  return buildGeometryScene({
    items: presentation.items,
    connections,
    getCardRect: (itemId) => rectangles.get(itemId) ?? null,
    getContextTitle: () => '',
  }).edges;
}

test('draft connection appears and disappears without rebuilding presentation', () => {
  const editor = {
    sourceId: 'source',
    selectedTargetIds: new Set(),
  };

  assert.equal(buildEdges({ editor }).length, 0);

  editor.selectedTargetIds.add('target');

  const addedEdges = buildEdges({ editor });
  assert.equal(addedEdges.length, 1);
  assert.equal(addedEdges[0].sourceId, 'source');
  assert.equal(addedEdges[0].targetId, 'target');
  assert.equal(addedEdges[0].draft, true);

  editor.selectedTargetIds.delete('target');

  assert.equal(buildEdges({ editor }).length, 0);
});

test('committed connection appears and disappears without rebuilding presentation', () => {
  const committed = [{
    id: 'connection-1',
    sourceId: 'source',
    targetId: 'target',
    kind: 'related',
    spacing: 'normal',
    position: 0,
  }];

  const addedEdges = buildEdges({
    persistedConnections: committed,
  });

  assert.equal(addedEdges.length, 1);
  assert.equal(addedEdges[0].draft, false);
  assert.equal(buildEdges({
    persistedConnections: [],
  }).length, 0);
});
