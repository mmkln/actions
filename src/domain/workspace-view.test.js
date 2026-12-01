import assert from 'node:assert/strict';
import test from 'node:test';

import {
  WORKSPACE_VIEW_MODES,
  createWorkspaceView,
  openDecompositionView,
  openSequenceView,
  openUpstreamView,
  parseWorkspaceView,
  workspaceViewUrl,
} from './workspace-view.js';

test('opens and parses a decomposition route', () => {
  const view = openDecompositionView('root-id');
  assert.equal(view.mode, WORKSPACE_VIEW_MODES.DECOMPOSITION);
  assert.equal(
    workspaceViewUrl(
      { href: 'https://actions.test/?foo=bar' },
      view,
    ),
    '/?foo=bar&view=decomposition&item=root-id',
  );
  assert.deepEqual(
    parseWorkspaceView({ search: '?view=decomposition&item=root-id' }),
    view,
  );
  assert.deepEqual(parseWorkspaceView({ search: '' }), createWorkspaceView());
});

test('opens and parses a sequence route', () => {
  const view = openSequenceView('root-id');
  assert.equal(view.mode, WORKSPACE_VIEW_MODES.SEQUENCE);
  assert.equal(
    workspaceViewUrl(
      { href: 'https://actions.test/?foo=bar' },
      view,
    ),
    '/?foo=bar&view=sequence&item=root-id',
  );
  assert.deepEqual(
    parseWorkspaceView({ search: '?view=sequence&item=root-id' }),
    view,
  );
});

test('opens and parses an upstream route', () => {
  const view = openUpstreamView();
  assert.equal(view.mode, WORKSPACE_VIEW_MODES.UPSTREAM);
  assert.equal(
    workspaceViewUrl(
      { href: 'https://actions.test/?foo=bar&item=stale' },
      view,
    ),
    '/?foo=bar&view=upstream',
  );
  assert.deepEqual(
    parseWorkspaceView({ search: '?view=upstream' }),
    view,
  );
});
