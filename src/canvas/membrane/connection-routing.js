import { getNodeAnchor } from './node-geometry.js';

const clamp = (x, bound) => Math.max(-bound, Math.min(bound, x));
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// Split one cubic at 1/2 to share the board's existing two-segment wire format.
function split(start, a, b, end) {
  const firstControl = mid(start, a);
  const lastControl = mid(b, end);
  const firstMidControl = mid(firstControl, mid(a, b));
  const secondMidControl = mid(lastControl, mid(a, b));
  return {
    start, firstControl, firstMidControl,
    midpoint: mid(firstMidControl, secondMidControl),
    secondMidControl, lastControl, end,
  };
}

const directions = { right: [1, 0], left: [-1, 0], top: [0, -1], bottom: [0, 1] };

export function routeConnection(source, target, cards, anchor, targetAnchor) {
  const dx = target.x + target.width / 2 - source.x - source.width / 2;
  const dy = target.y + target.height / 2 - source.y - source.height / 2;
  const vertical = Math.abs(dy) > Math.abs(dx) * 1.04;
  const steep = Math.abs(dy) > Math.abs(dx) * .8;
  function port(node, sign) {
    if (vertical) {
      return getNodeAnchor(node, sign * clamp(dx / Math.abs(dy) * .38, .3), sign * Math.sign(dy));
    }
    if (node.appearance?.shape === 'arrow' && steep) {
      return getNodeAnchor(node, sign * Math.sign(dx) * .26, sign * Math.sign(dy));
    }
    const slope = node.appearance?.shape === 'text' ? 0 : clamp(dy / Math.max(1, Math.abs(dx)) * .58, .58);
    return getNodeAnchor(node, sign * Math.sign(dx), sign * slope);
  }
  const origin = directions[anchor];
  const p = origin ? getNodeAnchor(source, ...origin, 0) : port(source, 1);
  // Snap to the side facing the source port, not the mouse position inside the card.
  const tx = p.x - target.x - target.width / 2;
  const ty = p.y - target.y - target.height / 2;
  const facing = directions[targetAnchor] ??
    (Math.abs(tx) >= Math.abs(ty) ? [Math.sign(tx), 0] : [0, Math.sign(ty)]);
  const q = !origin ? port(target, -1)
    : target.width === 0 && target.height === 0 ? { x: target.x, y: target.y }
      : getNodeAnchor(target, ...facing, 0);
  const x = q.x - p.x, y = q.y - p.y;
  // Only test obstacles near the route, not every card for every sample.
  const obstacles = cards.filter(n => n !== source && n !== target &&
    n.x <= Math.max(p.x, q.x) + 330 && n.x + n.width >= Math.min(p.x, q.x) - 330 &&
    n.y <= Math.max(p.y, q.y) + 330 && n.y + n.height >= Math.min(p.y, q.y) - 330);

  function candidate(bow) {
    const a = vertical ? { x: p.x + bow, y: p.y + y * .5 } : { x: p.x + x * .48, y: p.y + bow };
    const b = vertical ? { x: q.x + bow, y: q.y - y * .5 } : { x: q.x - x * .48, y: q.y + bow };
    if (origin) {
      const bend = Math.min(290, Math.hypot(x, y) * .45);
      a.x = p.x + origin[0] * bend + origin[1] * bow;
      a.y = p.y + origin[1] * bend + origin[0] * bow;
      b.x = q.x + facing[0] * bend + facing[1] * bow;
      b.y = q.y + facing[1] * bend + facing[0] * bow;
    } else if (!vertical && steep && source.appearance?.shape === 'arrow') {
      a.x = p.x;
      a.y = p.y + y * .68;
    }
    const samples = [];
    let blocked = false;
    for (let i = 1; i < 24; i++) {
      const t = i / 24, s = 1 - t;
      const px = p.x*s*s*s + 3*a.x*s*s*t + 3*b.x*s*t*t + q.x*t*t*t;
      const py = p.y*s*s*s + 3*a.y*s*s*t + 3*b.y*s*t*t + q.y*t*t*t;
      if (i % 4 === 0) samples.push({ x: px, y: py });
      if (obstacles.some(n => px >= n.x - 8 && px <= n.x + n.width + 8 &&
          py >= n.y - 8 && py <= n.y + n.height + 8)) blocked = true;
    }
    return { ...split(p, a, b, q), samples, blocked };
  }
  const direct = candidate(!origin && Math.abs(vertical ? x : y) < 50 ? 4 : 0);
  if (!direct.blocked) return direct;
  for (const bow of [-90, 90, -185, 185, -320, 320]) {
    const route = candidate(bow);
    if (!route.blocked) return route;
  }
  return direct;
}
