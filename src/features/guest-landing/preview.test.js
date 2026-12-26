import test from 'node:test';
import assert from 'node:assert/strict';
import { guestLandingView } from './view.js';
import { example, connections } from './example.js';
import { resolveNodeAppearance } from '../../canvas/membrane/appearance.js';

test('one sign-in action and a local, non-interactive example using real card types', () => {
  const view = guestLandingView();
  assert.equal((view.match(/<button/g) ?? []).length, 1);
  assert.match(view, /Увійти з Majom ID/);
  assert.match(view, /data-guest-preview inert/);
  assert.doesNotMatch(view, /Checking|type="search"/);
  assert.deepEqual(example.map(({ type, knowledgeKind }) =>
    resolveNodeAppearance(type, knowledgeKind).shape), ['text', 'hexagon', 'ticket', 'arrow']);
  const ids = new Set(example.map(node => node.id));
  assert.ok(connections.flat().every(id => ids.has(id)));
});
