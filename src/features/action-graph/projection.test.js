import test from 'node:test';
import assert from 'node:assert/strict';
import { createActionGraph } from '../../domain/action-graph/model.js';
import { projectDependencies } from './projection.js';
import * as DependencyLayout from '../orbital-map/layout.js';
import { searchKey } from '../graph-workspace/search-key.js';

function graph(ids, relations, statuses = {}) {
  return {
    actions: ids.split(' ').map((id) => ({ id, title: id, completed: statuses[id] === 'completed' })),
    relations: relations.map(([source_id, target_id, kind = 'decomposition'], position) => ({
      id: String(position),
      source_id,
      target_id,
      kind,
      position,
    })),
  };
}

const project = (payload) => projectDependencies(createActionGraph(payload));

test('position never creates an implicit sequence and standalone actions are included', () => {
  const g = graph('a b c d', [
    ['c', 'b'],
    ['c', 'a'],
  ]);
  g.relations.reverse();
  const model = project(g);
  assert.deepEqual(model.nodes.get('c').children, ['b', 'a']);
  assert.deepEqual(model.ready, new Set(['b', 'a', 'd']));
  assert.deepEqual(model.inspect('b').unlocks, []);
});

test('a cross-branch gate and a sequence must both clear before the next step opens', () => {
  const g = graph('product research test publish finance check budget', [
    ['product', 'research'],
    ['product', 'test'],
    ['product', 'publish'],
    ['finance', 'check'],
    ['finance', 'budget'],
    ['research', 'test', 'sequence'],
    ['test', 'publish', 'sequence'],
    ['check', 'budget', 'sequence'],
    ['budget', 'publish', 'blocking'],
  ]);
  const before = JSON.stringify(g);
  let m = project(g);
  assert.equal(m.initial, 'publish');
  assert.deepEqual([...m.inspect('product').external.get('check')], ['publish']);
  assert.equal(m.inspect('product').external.has('research'), false);
  assert.deepEqual(m.inspect('publish').steps.sort(), ['check', 'research']);
  const info = m.inspect('publish');
  assert.deepEqual(info.groups.get('budget'), ['check']);
  assert.deepEqual(info.groups.get('test'), ['research']);
  assert.deepEqual([...info.route('check')], ['check', 'budget', 'publish']);
  assert.ok(info.related.has('budget') && info.related.has('test'));
  assert.equal(m.trace('check').unlocks, undefined);
  assert.deepEqual(m.inspect('research').unlocks, ['test']);
  assert.deepEqual(m.inspect('check').unlocks, ['budget']);
  assert.equal(JSON.stringify(g), before);
  for (const a of g.actions) if (['research', 'test', 'check'].includes(a.id)) a.completed = true;
  m = project(g);
  assert.deepEqual(m.inspect('budget').unlocks.sort(), ['finance', 'publish']);
  g.actions.find((a) => a.id === 'test').completed = false;
  m = project(g);
  assert.deepEqual(m.inspect('budget').unlocks, ['finance']);
  assert.deepEqual(m.inspect('test').unlocks, []);
});

test('one external prerequisite can explain several components without duplicating steps', () => {
  const m = project(
    graph('root a b c outside', [
      ['root', 'a'],
      ['root', 'b'],
      ['root', 'c'],
      ['outside', 'a', 'blocking'],
      ['outside', 'b', 'blocking'],
    ]),
  );
  const info = m.inspect('root');
  assert.deepEqual([...info.external.get('outside')].sort(), ['a', 'b']);
  assert.deepEqual(info.steps.sort(), ['c', 'outside']);
  assert.deepEqual(info.outside, ['outside']);
});

test('the budget route excludes siblings inheriting the same gate', () => {
  const m = project(
    graph('cost reserve plan recurring budget test publish', [
      ['cost', 'reserve', 'sequence'],
      ['reserve', 'plan'],
      ['reserve', 'recurring'],
      ['reserve', 'budget', 'sequence'],
      ['budget', 'publish', 'blocking'],
      ['test', 'publish', 'sequence'],
    ]),
  );
  const info = m.inspect('publish');
  assert.deepEqual(info.route('cost'), new Set(['cost', 'reserve', 'budget', 'publish']));
  assert.deepEqual(info.chain, new Set(['publish', 'budget', 'reserve', 'cost', 'test']));
  assert.deepEqual(info.groups.get('budget'), ['cost']);
  assert.deepEqual(m.inspect('plan').route('cost'), new Set(['cost', 'reserve', 'plan']));
  assert.deepEqual(m.inspect('plan').chain, new Set(['cost', 'reserve', 'plan']));
});

test('shared steps are shown once and retain the path to both gates', () => {
  const m = project(
    graph('start a b goal', [
      ['start', 'a', 'blocking'],
      ['start', 'b', 'blocking'],
      ['a', 'goal', 'sequence'],
      ['b', 'goal', 'blocking'],
    ]),
  );
  const info = m.inspect('goal');
  assert.deepEqual([...info.shared.get('start')].sort(), ['a', 'b']);
  assert.equal(info.groups.size, 0);
  assert.deepEqual(info.route('start'), new Set(['start', 'a', 'b', 'goal']));
});

test('reveal moves only the clipped portion of a label and respects control bands', () => {
  const p = { x: 200, y: 0, hit: 26, caption: { cx: 270, cy: 0, dx: 50, dy: 15 } };
  const shift = (origin) => DependencyLayout.revealShift(p, origin, 600, 60, 440);
  assert.deepEqual(shift({ x: 240, y: 200 }), { dx: 0, dy: 0 });
  assert.deepEqual(shift({ x: 300, y: 200 }), { dx: -28, dy: 0 });
  assert.deepEqual(shift({ x: 240, y: 480 }), { dx: 0, dy: -66 });
});

test('Ukrainian search ignores variants of apostrophes, whitespace and case', () => {
  for (const word of [" ЗДОРОВ'Я ", 'Здоровʼя', 'Здоров’я', 'здоровя']) {
    assert.equal(searchKey(word), 'здоровя');
  }
  assert.equal(searchKey('  Нова   гілка '), 'нова гілка');
});

test('pan correction keeps an actual node visible even in an empty corner', () => {
  const points = new Map([
    ['a', { x: -90, y: 100, r: 8 }],
    ['b', { x: 120, y: -200, r: 8 }],
  ]);
  const shift = DependencyLayout.correction(points, 300, 60, 300);
  assert.deepEqual(shift, { dx: 106, dy: 0 });
  for (const p of points.values()) {
    p.x += shift.dx;
    p.y += shift.dy;
  }
  assert.equal(DependencyLayout.correction(points, 300, 60, 300), null);
  assert.equal(DependencyLayout.correction(new Map(), 300, 60, 300), null);
});

test('the narrow view preserves sibling order and supports directional focus', () => {
  const m = project(
    graph('p a b c sub other', [
      ['p', 'a'],
      ['p', 'b'],
      ['p', 'c'],
      ['a', 'sub'],
      ['a', 'b', 'sequence'],
    ]),
  );
  const points = DependencyLayout.branchPoints(m, 'p', 393, 420);
  assert.deepEqual([...points.keys()], ['p', 'a', 'b', 'c']);
  assert.ok(points.get('b').y - points.get('a').y >= 44);
  assert.equal(DependencyLayout.neighbor(points, 'p', 'ArrowRight'), 'b');
  assert.equal(DependencyLayout.neighbor(points, 'b', 'ArrowUp'), 'a');
  assert.equal(DependencyLayout.neighbor(points, 'b', 'ArrowDown'), 'c');
  assert.equal(DependencyLayout.neighbor(points, 'b', 'ArrowLeft'), 'p');
  assert.equal(DependencyLayout.neighbor(points, 'a', 'ArrowUp'), undefined);
});

test('inherited blockers open the eligible children and a composite closes explicitly', () => {
  const g = graph('gate project step late after', [
    ['project', 'step'],
    ['project', 'late'],
    ['gate', 'project', 'blocking'],
    ['step', 'late', 'sequence'],
    ['project', 'after', 'sequence'],
  ]);
  const m = project(g);
  assert.equal(m.nodes.get('step').state, 'locked');
  assert.deepEqual(m.inspect('step').path, ['project']);
  assert.deepEqual(
    m.inspect('step').gates.map((e) => e.to),
    ['project'],
  );
  assert.deepEqual(m.inspect('late').steps, ['gate']);
  assert.deepEqual(m.inspect('gate').unlocks, ['step']);
  for (const a of g.actions) if (['gate', 'step'].includes(a.id)) a.completed = true;
  assert.deepEqual(project(g).inspect('late').unlocks, ['project']);
  g.actions.find((a) => a.id === 'late').completed = true;
  assert.deepEqual(project(g).inspect('project').unlocks, ['after']);
});

test('layout retains every node in an empty, deep or broad tree and selection never moves them', () => {
  const empty = { actions: [], relations: [] };
  assert.equal(DependencyLayout.layout(project(empty)).points.size, 0);
  for (const deep of [false, true]) {
    const ids = Array.from({ length: 64 }, (_, i) => String(i));
    const g = graph(
      ids.join(' '),
      ids.slice(1).map((id, i) => [deep ? ids[i] : '0', id]),
    );
    const m = project(g);
    const l = DependencyLayout.layout(m);
    m.inspect('0');
    assert.deepEqual(DependencyLayout.layout(m), l);
    const places = Array.from(l.points.values(), (p) => [p.x, p.y].map((x) => x.toFixed(5)).join(','));
    assert.equal(new Set(places).size, ids.length);
  }
});

test('crowded siblings spread on their orbit while roots, order and input stay fixed', () => {
  const ids = ['r', 'a', 'b', 'c', 's'];
  const m = project(
    graph(ids.join(' '), [
      ['r', 'a'],
      ['r', 'b'],
      ['r', 'c'],
    ]),
  );
  const layout = DependencyLayout.layout(m);
  const center = layout.points.get('r').angle;
  const radius = layout.points.get('a').r;
  for (const [i, id] of ['a', 'b', 'c'].entries()) {
    const angle = center + (i - 1) * 0.06;
    Object.assign(layout.points.get(id), { angle, x: radius * Math.cos(angle), y: radius * Math.sin(angle) });
  }
  const original = structuredClone(layout);
  const scale = 220 / radius;
  const points = DependencyLayout.spreadOnOrbits(layout, m, scale, scale);
  assert.deepEqual(layout, original);
  for (const id of m.roots) assert.deepEqual(points.get(id), layout.points.get(id));
  for (const [a, b] of [
    ['a', 'b'],
    ['b', 'c'],
  ]) {
    const p = points.get(a),
      q = points.get(b);
    assert.ok(p.angle < q.angle);
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) * scale >= 28 - 1e-6);
  }
});

test('orbit adjustment remains bounded on uneven 106, 300 and 500 action trees', () => {
  for (const count of [106, 300, 500]) {
    const ids = Array.from({ length: count }, (_, i) => 'n' + i);
    const relations = ids
      .slice(3)
      .map((id, i) => [ids[i < 10 ? i % 3 : i % 5 === 0 ? 1 : Math.floor(i * 0.81)], id]);
    const m = project(graph(ids.join(' '), relations));
    const layout = DependencyLayout.layout(m);
    for (const scale of [5, 32, 90]) {
      const points = DependencyLayout.spreadOnOrbits(layout, m, scale, scale * 0.86);
      assert.equal(points.size, count);
      const rows = new Map();
      for (const [id, p] of points) {
        const original = layout.points.get(id);
        const root = layout.points.get(m.nodes.get(id).root);
        assert.ok(Math.abs(Math.hypot(p.x, p.y) - original.r) < 1e-8);
        assert.ok(Math.abs(p.angle - original.angle) <= Math.PI / 36 + 1e-8);
        assert.ok(Math.abs(p.angle - root.angle) <= root.span / 2 + 1e-8);
        if (p.level === 1) assert.deepEqual(p, original);
        if (!rows.has(p.level)) rows.set(p.level, []);
        rows.get(p.level).push(id);
      }
      for (const ids of rows.values()) {
        const byAngle = (map) => (a, b) => map.get(a).angle - map.get(b).angle;
        assert.deepEqual([...ids].sort(byAngle(points)), [...ids].sort(byAngle(layout.points)));
      }
    }
  }
});

test('the radial world stays fixed when the panel or viewport changes size', () => {
  const m = project(
    graph('root a b c sub other', [
      ['root', 'a'],
      ['root', 'b'],
      ['root', 'c'],
      ['a', 'sub'],
    ]),
  );
  const layout = DependencyLayout.layout(m);
  const geometry = DependencyLayout.worldGeometry(layout, m);
  const copy = structuredClone(geometry);
  const zooms = [];
  for (const [w, h] of [
    [1154, 799],
    [802, 799],
    [580, 799],
    [1519, 799],
    [360, 372],
  ]) {
    const zoom = DependencyLayout.fitZoom(geometry, w, h);
    zooms.push(zoom);
    for (const [id, p] of geometry.world) {
      assert.ok(Math.abs(Math.hypot(p.x, p.y) - layout.points.get(id).r * geometry.unit) < 1e-8);
      assert.ok(Math.abs(p.x * zoom) < w / 2 && Math.abs(p.y * zoom) < h / 2);
    }
    assert.deepEqual(geometry, copy);
  }
  assert.ok(zooms[2] < zooms[0] && zooms[4] < zooms[2]);
});

test('framing a wide branch can zoom below 100% in a narrow map', () => {
  const points = new Map([
    ['a', { x: -400, y: 20 }],
    ['b', { x: 400, y: -20 }],
  ]);
  const view = DependencyLayout.frameView(points, ['a', 'b'], 580, 800, 0.4);
  assert.ok(view.zoom < 1 && view.zoom > 0.4);
  for (const p of points.values()) assert.ok(Math.abs(view.x + p.x * view.zoom) <= 580 / 2 - 88);
});

test('after linking, preserve the current view or reveal both endpoints without zooming in', () => {
  const camera = { zoom: 2, x: 23, y: 16, branch: null };
  const a = { x: 0, y: 0 };
  assert.deepEqual(DependencyLayout.pairView(camera, a, { x: 20, y: 10 }, 720, 640), camera);
  for (const b of [
    { x: 650, y: -210 },
    { x: -450, y: 890 },
  ]) {
    const view = DependencyLayout.pairView(camera, a, b, 720, 640);
    assert.ok(view.zoom < camera.zoom);
    for (const p of [a, b]) {
      assert.ok(Math.abs(p.x * view.zoom + view.x) <= 232.01);
      assert.ok(Math.abs(p.y * view.zoom + view.y) <= 184.01);
    }
  }
});
