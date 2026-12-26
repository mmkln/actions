import assert from 'node:assert/strict';
import test from 'node:test';

import {
  WORKSPACE_VIEW_MODES,
  createWorkspaceView,
  openActionView,
  openDependenciesView,
  openRequirementsView,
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

test('legacy action routes preserve the placement for resolution, never as an action ID', () => {
  for (const mode of ['sequence', 'decomposition']) {
    const legacy = parseWorkspaceView({ search: '?view=' + mode + '&item=card' });
    assert.deepEqual(legacy, { mode: WORKSPACE_VIEW_MODES.ACTION, legacyItemId: 'card' });
  }
  assert.deepEqual(parseWorkspaceView({ search: '' }), createWorkspaceView());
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

test('only an explicit action workspace has a root; selection never changes it', () => {
  const view = openActionView('site', 'step');
  const path = workspaceViewUrl('https://actions.test/?foo=1&view=dependencies&action=old', view);
  assert.equal(path, '/?foo=1&view=action&root=site&action=step');
  const url = new URL(path, 'https://actions.test');
  assert.deepEqual(parseWorkspaceView(url), view);
  assert.equal(workspaceViewUrl(url, openActionView('site')), '/?foo=1&view=action&root=site');
  assert.equal(workspaceViewUrl(url, openDependenciesView('site')), '/?foo=1&view=dependencies&action=site');
  assert.equal(workspaceViewUrl(url, openRequirementsView('form')), '/?foo=1&view=requirements&requirement=form');
  assert.equal(workspaceViewUrl(url, createWorkspaceView()), '/?foo=1');
  assert.deepEqual(parseWorkspaceView({ search: '?view=action&action=step' }), createWorkspaceView());
  assert.throws(() => openActionView(null), /root/);
});
