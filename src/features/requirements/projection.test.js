import test from 'node:test';
import assert from 'node:assert/strict';
import { projectRequirements } from './projection.js';
import { layout } from '../orbital-map/layout.js';
import { edgeAt } from '../graph-workspace/gestures.js';

const data = {
  achievements: [{ id: 'group', title: 'Відео' }],
  requirements: ['a', 'b', 'c', 'd'].map((id) => ({
    id, title: id, achievement: id === 'd' ? null : 'group',
  })),
  gaps: [{ id: 'g', title: 'Аудіо', requirement: 'a' }],
  dependencies: [
    { id: 'ab', source_id: 'a', target_id: 'b' },
    { id: 'cb', source_id: 'c', target_id: 'b' },
    { id: 'bd', source_id: 'b', target_id: 'd' },
  ],
};

test('trace follows prerequisites and dependants without crossing to unrelated co-prerequisites', () => {
  const model = projectRequirements(data);
  assert.deepEqual(model.inspect('a').chain, new Set(['a', 'b', 'd']));
  assert.deepEqual(model.inspect('b').chain, new Set(['a', 'b', 'c', 'd']));
  assert.equal(model.wouldCycle('d', 'a'), true);
  assert.equal(model.wouldCycle('a', 'c'), false);
  assert.equal(model.nodes.get('a').badge, '1 прогалина');
  assert.equal(model.nodes.get('b').badge, null);
  assert.equal(model.nodes.get('b').state, 'requirement');
});

test('dependencies never change orbits and membership edges are not editable', () => {
  const model = projectRequirements(data);
  const empty = projectRequirements({ ...data, dependencies: [], requirements: [...data.requirements].reverse() });
  assert.deepEqual(layout(model), layout(empty));
  assert.equal(model.nodes.get('achievement:group').canConnect, false);
  assert.deepEqual(model.ancestors('d'), []);
  const edge = model.edges.find((item) => item.type === 'membership');
  assert.equal(edgeAt([{ edge }], { x: 0, y: 0 }), undefined);
});
