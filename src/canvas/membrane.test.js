import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGeometryScene } from './geometry-scene.js';
import { createGeometryIndex } from './geometry-index.js';
import { resolveNodeAppearance } from './membrane/appearance.js';
import { measureNode, getNodeAnchor, contentBounds } from './membrane/node-geometry.js';
import { TICKET } from './membrane/ticket-geometry.js';
import { routeConnection } from './membrane/connection-routing.js';
import { nodeEmphasis } from './membrane/emphasis.js';
import { cardView } from '../ui/card.js';
import { THOUGHT_KINDS } from '../domain/thought-kinds.js';
import { materials } from './membrane/materials.js';

function lens(id, kind, x, y, knowledgeKind) {
  const appearance = resolveNodeAppearance(kind, knowledgeKind);
  return { id, kind, x, y, ...measureNode(appearance, 170, 90) };
}

test('motive is a resource; hypothesis and question are thought presentations', () => {
  assert.equal(resolveNodeAppearance('motive').shape, 'ellipse');
  assert.equal(resolveNodeAppearance('thought', 'motive'), null);
  assert.equal(resolveNodeAppearance('thought', 'link').layout, 'source');
  assert.equal(resolveNodeAppearance('task'), null);
  assert.equal(resolveNodeAppearance('thought', 'question').shape, 'text');
  assert.equal(resolveNodeAppearance('thought', 'hypothesis').shape, 'hexagon');
  const view = cardView({
    type: 'action', title: '<script> & "x"', canOpen: true,
    appearance: resolveNodeAppearance('action'),
  });
  assert.doesNotMatch(view, /<script>/);
  assert.match(view, /data-card-open/);
  assert.match(view, /connection-handle/);
  assert.match(view, /canvas-card-remove/);
});

test('requirement uses the same content in a glass ticket, not a kind of thought', () => {
  const appearance = resolveNodeAppearance('requirement');
  assert.equal(appearance.shape, 'ticket');
  assert.ok(materials[appearance.material]);
  assert.equal(resolveNodeAppearance('thought', 'requirement'), null);
  const render = loading => cardView({ type: 'requirement', title: '<title>', appearance, loading });
  assert.match(render(false), /&lt;title&gt;/);
  assert.match(render(true), /card-skeleton/);
  assert.doesNotMatch(render(true), /&lt;title&gt;/);
  const shape = measureNode(appearance, 264, 198);
  assert.deepEqual(contentBounds(shape), { width: 264, height: 198 });
  const snapped = measureNode(appearance, 264, 198, true);
  assert.equal(snapped.rx + snapped.ticket.notchX, TICKET.stub);
  assert.ok(contentBounds(snapped).width >= 264);
});

test('ticket ports meet both concave notches and the rounded corners, not the bounding box', () => {
  const card = lens('r', 'requirement', -24, 16);
  const { x, y, rx, ry, radius, width, height } = card;
  for (const sign of [-1, 1]) {
    const port = getNodeAnchor(card, TICKET.stub - rx, sign * ry, 0);
    const notchY = sign < 0 ? y : y + height;
    assert.ok(Math.abs(Math.hypot(port.x - x - TICKET.stub, port.y - notchY) - TICKET.notch) < 1e-6);
    assert.ok(port.y > y && port.y < y + height);
    const corner = getNodeAnchor(card, rx, sign * ry, 0);
    const centerY = y + ry + sign * (ry - radius);
    assert.ok(Math.abs(Math.hypot(corner.x - x - width + radius, corner.y - centerY) - radius) < 1e-6);
  }
  assert.deepEqual(getNodeAnchor(card, -1, 0), { x: x - 7, y: y + ry });
});

test('all thought kinds have an icon, a layout and matching glass geometry when needed', () => {
  for (const kind of THOUGHT_KINDS) {
    const appearance = resolveNodeAppearance('thought', kind);
    assert.ok(appearance.icon && appearance.accent, kind);
    const node = measureNode(appearance, 170, 90);
    if (appearance.layout === 'structured') {
      assert.ok(materials[appearance.material], kind);
      assert.ok(node.pathData.endsWith('Z'), kind);
      assert.equal(node.vertices.length, kind === 'hypothesis' ? 12 : 8);
    } else {
      assert.ok(['free', 'source'].includes(appearance.layout), kind);
      assert.equal(appearance.material, null);
      assert.equal(node.pathData, null);
    }
  }
});

test('membrane keeps quotes and sanitized link metadata without exposing raw HTML', () => {
  const view = (kind, title, link) => cardView({
    type: 'thought', title, link, knowledgeKind: kind, appearance: resolveNodeAppearance('thought', kind),
  });
  assert.match(view('quote', '«Приклад»'), /<blockquote[^>]*>«Приклад»<\/blockquote>/);
  const valid = view('link', '', { title: '<title>', url: 'https://www.example.org/page' });
  assert.match(valid, /&lt;title&gt;/);
  assert.match(valid, /target="_blank" rel="noopener noreferrer"/);
  assert.match(valid, />example.org<\/span>/);
  assert.doesNotMatch(view('link', 'Title', { url: 'javascript:alert(1)' }), /href=|membrane-domain/);
});

test('wire ports lie on the curved outline plus a small gap', () => {
  const oval = lens('m', 'motive', 20, -40);
  const a = getNodeAnchor(oval, 3, 4);
  const dx = a.x - oval.x - oval.rx - 7 * .6;
  const dy = a.y - oval.y - oval.ry - 7 * .8;
  assert.ok(Math.abs(Math.hypot(dx / oval.rx, dy / oval.ry) - 1) < 1e-6);
  for (const shape of [
    lens('a', 'action', 1, 0), lens('h', 'thought', 3, 0, 'hypothesis'),
    lens('d', 'thought', 4, 0, 'decision'),
  ]) {
    const right = getNodeAnchor(shape, 1, 0);
    assert.ok(Math.abs(right.x - shape.x - shape.width - 7) < .1);
    assert.equal(right.y, shape.ry);
    assert.ok(shape.pathData.endsWith('Z'));
  }
});

test('a wire bows around a third card and uses the existing cubic format', () => {
  const start = lens('a', 'action', 0, 0);
  const end = lens('h', 'thought', 980, 0, 'hypothesis');
  const obstacle = lens('q', 'thought', 550, 28, 'question');
  const curve = routeConnection(start, end, [start, end, obstacle]);
  assert.equal(curve.blocked, false);
  assert.ok(curve.midpoint.y < obstacle.y || curve.midpoint.y > obstacle.y + obstacle.height);
  assert.ok(curve.start.x > start.width);
  assert.ok(curve.end.x < end.x);
});

test('one context can have distant islands; moving a member rebuilds wires and hit targets', () => {
  const a = lens('a', 'action', 0, 0);
  const m = lens('m', 'motive', 450, 0);
  const far = lens('q', 'thought', 90000, -70000, 'question');
  const nodes = [a, m, far];
  const index = createGeometryIndex();
  function rebuild() {
    const scene = buildGeometryScene({
      membrane: true,
      items: [
        { id: 'v', kind: 'context' },
        ...nodes.map(node => ({ ...node, context_item_id: 'v' })),
      ],
      getCardRect: id => nodes.find(n => n.id === id),
      getContextTitle: () => 'Upwork',
      connections: [{ id: 'wire', sourceId: a.id, targetId: m.id }],
    });
    index.setScene(scene);
    return scene;
  }
  const first = rebuild();
  assert.equal(first.regions[0].islands.length, 2);
  assert.equal(index.hitTestContext({ x: far.x + 10, y: far.y + 10 }).contextItemId, 'v');
  assert.equal(index.hitTestContext({ x: 9000, y: -7000 }), null);
  assert.equal(first.edges[0].motive, true);
  const emphasis = nodeEmphasis(first.edges, new Set(['a']));
  assert.ok(emphasis('a') > emphasis('m') && emphasis('m') > emphasis('q'));
  m.x += 1200;
  const moved = rebuild();
  assert.equal(moved.regions[0].islands.length, 3);
  assert.ok(moved.edges[0].geometry.end.x > first.edges[0].geometry.end.x + 1100);
  assert.equal(index.hitTestContext({ x: 550, y: 80 }), null);
  assert.deepEqual(index.hitTestContext({ x: m.x + 80, y: 80 }).islandMemberIds, ['m']);
});
