import { routeConnection } from '../../canvas/membrane/connection-routing.js';
import { drawArrow, traceWire } from '../../canvas/membrane/wire-renderer.js';

export function makeWire(edge, cards, obstacles, endpoint) {
  const source = cards.get(edge.from);
  const target = cards.get(edge.to) ?? endpoint;
  if (!source || !target) return null;
  const hierarchy = edge.type === 'decomposition';
  const sameColumn = source.x === target.x;
  const geometry = routeConnection(source, target, obstacles,
    hierarchy || sameColumn || endpoint ? 'right' : undefined,
    hierarchy ? 'left' : sameColumn ? 'right' : undefined);
  const path = new Path2D();
  traceWire(path, geometry);
  return { sourceId: edge.from, targetId: edge.to, edge, geometry, path };
}

export function hitWire(ctx, wires, point, scale) {
  ctx.save();
  ctx.resetTransform();
  ctx.lineWidth = 16 / scale;
  const wire = wires.findLast(w => ctx.isPointInStroke(w.path, point.x, point.y));
  ctx.restore();
  return wire?.edge;
}

export function drawCardWires(ctx, scene, palette, scale, emphasis) {
  for (const { edge, geometry, path, draft } of scene.edges) {
    const hierarchy = edge.type === 'decomposition';
    const color = hierarchy ? palette.wire :
      edge.type === 'blocking' ? palette.blocking : palette.sequence;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = (draft ? 3 : hierarchy ? 1.8 : 2.2) / scale;
    ctx.lineCap = 'round';
    ctx.globalAlpha = draft ? 1 : Math.min(1, .5 + Math.min(emphasis(edge.from), emphasis(edge.to)));
    if (edge.type === 'blocking') ctx.setLineDash([6 / scale, 6 / scale]);
    ctx.stroke(path);
    for (const p of hierarchy ? [geometry.start, geometry.end] : [geometry.start]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.7 / scale, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!hierarchy) drawArrow(ctx, geometry, (draft ? 14 : 11) / scale);
    ctx.restore();
  }
}
