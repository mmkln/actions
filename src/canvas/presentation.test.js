import assert from 'node:assert/strict';
import test from 'node:test';

import { WORKSPACE_VIEW_MODES } from '../domain/workspace-view.js';
import {
  createBoardPresentation,
  resolvePresentationConnections,
  resolvePresentationPosition,
} from './presentation.js';

test('board presentation reads live item coordinates', () => {
  const item = { id: 'item-1', x: 10, y: 20 };
  const presentation = createBoardPresentation({
    items: [item],
  });

  assert.equal('positions' in presentation, false);
  assert.deepEqual(
    resolvePresentationPosition(presentation, item),
    { x: 10, y: 20 },
  );

  item.x = 120;
  item.y = 240;

  assert.deepEqual(
    resolvePresentationPosition(presentation, item),
    { x: 120, y: 240 },
  );
});

test('derived presentation uses calculated positions', () => {
  const item = { id: 'item-1', x: 10, y: 20 };
  const presentation = {
    mode: WORKSPACE_VIEW_MODES.DECOMPOSITION,
    positions: new Map([
      ['item-1', { x: 300, y: 400 }],
    ]),
  };

  assert.deepEqual(
    resolvePresentationPosition(presentation, item),
    { x: 300, y: 400 },
  );
});

test('derived presentation requires a position for every rendered item', () => {
  assert.throws(
    () => resolvePresentationPosition(
      {
        mode: WORKSPACE_VIEW_MODES.SEQUENCE,
        positions: new Map(),
      },
      { id: 'missing', x: 10, y: 20 },
    ),
    /Missing sequence position for item missing/,
  );
});

test('board presentation does not snapshot mutable state', () => {
  const presentation = createBoardPresentation({
    items: [],
  });

  assert.equal('positions' in presentation, false);
  assert.equal('connections' in presentation, false);
});

test('board presentation resolves current connections', () => {
  const presentation = createBoardPresentation({
    items: [],
  });
  const first = [{ id: 'first' }];
  const second = [{ id: 'second' }];

  assert.equal(
    resolvePresentationConnections(presentation, first),
    first,
  );
  assert.equal(
    resolvePresentationConnections(presentation, second),
    second,
  );
});

test('derived presentation keeps calculated connections', () => {
  const derived = [{ id: 'derived' }];
  const board = [{ id: 'board' }];
  const presentation = {
    mode: WORKSPACE_VIEW_MODES.DECOMPOSITION,
    connections: derived,
  };

  assert.equal(
    resolvePresentationConnections(presentation, board),
    derived,
  );
});

test('derived presentation requires calculated connections', () => {
  assert.throws(
    () => resolvePresentationConnections(
      {
        mode: WORKSPACE_VIEW_MODES.SEQUENCE,
      },
      [],
    ),
    /Missing sequence connections/,
  );
});
