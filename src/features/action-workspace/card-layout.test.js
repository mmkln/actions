import test from 'node:test';
import assert from 'node:assert/strict';
import { createActionGraph } from '../../domain/action-graph/model.js';
import { projectDependencies } from '../action-graph/projection.js';
import { layoutCards } from './card-layout.js';
import { visibleActions } from './scope.js';
import { routeConnection } from '../../canvas/membrane/connection-routing.js';
import { measureNode } from '../../canvas/membrane/node-geometry.js';
import { resolveNodeAppearance } from '../../canvas/membrane/appearance.js';

const model = projectDependencies(createActionGraph({
  actions: ['root', 'abs', 'stretch', 'boxing', 'training', 'external', 'free'].map(id => ({ id, title: id })),
  relations: [
    ['root', 'boxing'], ['root', 'abs'], ['root', 'stretch'], ['boxing', 'training'],
    ['stretch', 'abs', 'sequence'], ['external', 'training', 'blocking'],
  ].map(([source_id, target_id, kind = 'decomposition'], position) => ({ source_id, target_id, kind, position })),
}));
const arrow = resolveNodeAppearance('action');
const sizes = new Map(model.order.map(id => [id, measureNode(arrow, 210, id === 'training' ? 170 : 35)]));

test('focused actions show the branch and direct gates but exclude unrelated actions', () => {
  const branch = visibleActions(model, 'root');
  assert.equal(branch.size, 6);
  assert.ok(branch.has('external'));
  assert.ok(!branch.has('free'));
  assert.deepEqual(visibleActions(model, 'abs'), branch);
  assert.deepEqual(visibleActions(model, 'boxing'), new Set(['boxing', 'training', 'external']));
  assert.equal(visibleActions(model, null), null);
  assert.equal(visibleActions(model, 'missing'), null);
});

for (const aspect of [.45, 1.65]) {
  test('measured forest honors explicit sequence and avoids overlap at aspect ' + aspect, () => {
    const cards = layoutCards(model, sizes, aspect);
    assert.equal(cards.size, sizes.size);
    for (const a of cards.values()) for (const b of cards.values()) {
      if (a === b) continue;
      assert.ok(a.x + a.width < b.x || b.x + b.width < a.x ||
        a.y + a.height < b.y || b.y + b.height < a.y);
    }
    const root = cards.get('root'), box = cards.get('boxing'), child = cards.get('training');
    assert.ok(root.x < box.x && box.x < child.x);
    assert.equal(box.y + box.ry, child.y + child.ry);
    const a = cards.get('stretch'), b = cards.get('abs');
    assert.ok(a.y < b.y);
    const arc = routeConnection(a, b, [...cards.values()], 'right', 'right');
    assert.ok(arc.midpoint.x > a.x + a.width && arc.lastControl.x > arc.end.x);
    const wire = routeConnection(root, a, [], 'right', 'left');
    assert.ok(Math.abs(wire.end.x - a.x) < .1);
    assert.equal(wire.end.y, a.y + a.ry);
  });
}
