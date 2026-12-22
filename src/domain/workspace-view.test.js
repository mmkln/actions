import assert from 'node:assert/strict';
import test from 'node:test';

import {
  WORKSPACE_VIEW_MODES,
  createWorkspaceView,
  openDecompositionView,
  openDependenciesView,
  openRequirementsView,
  openSequenceView,
  openUpstreamView,
  parseWorkspaceView,
  workspaceViewUrl,
} from './workspace-view.js';

test('requirement routes round-trip separately from actions and placements', () => {
  for (const id of ['id', 'achievement:goal', null]) {
    const view = openRequirementsView(id);
    const path = workspaceViewUrl('https://actions.test/?foo=bar&action=stale&item=stale', view);
    assert.ok(!path.includes('stale'));
    assert.deepEqual(parseWorkspaceView(new URL(path, 'https://actions.test')), view);
    assert.equal(workspaceViewUrl('https://actions.test' + path, createWorkspaceView()), '/?foo=bar');
  }
});

test('dependencies use action IDs, never a canvas placement ID', () => {
  const view = openDependenciesView('action-id');
  const path = workspaceViewUrl('https://actions.test/?foo=bar&item=stale', view);
  assert.equal(path, '/?foo=bar&view=dependencies&action=action-id');
  assert.deepEqual(parseWorkspaceView(new URL(path, 'https://actions.test')), view);
  assert.deepEqual(parseWorkspaceView({ search: '?view=dependencies&item=stale' }), openDependenciesView());
  assert.equal(workspaceViewUrl('https://actions.test' + path, createWorkspaceView()), '/?foo=bar');
});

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
