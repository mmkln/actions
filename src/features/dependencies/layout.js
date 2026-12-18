// Stable world coordinates, independent of the viewport. The projection
// already orders siblings and roots by explicit sequence chains.
export function layout(model, selection = model.initial) {
  const { nodes, order, roots } = model;
  const sizes = new Map();
  for (const id of order.slice().reverse()) {
    const children = nodes.get(id).children;
    let width = 0,
      depth = 1;
    for (const key of children) {
      const child = sizes.get(key);
      width += child.width;
      depth = Math.max(depth, child.depth + 1);
    }
    sizes.set(id, { width: Math.max(width, nodes.get(id).parent ? 222 : 360), depth });
  }

  // Pack independent clusters separately. Cross-branch dependencies keep
  // trees on the same row, without turning a blocker into a parent.
  const groups = new Map(),
    membership = new Map();
  for (const id of roots) {
    if (!nodes.get(id).relations.length && id !== selection) continue;
    if (!membership.has(id)) {
      const connected = new Set([id]);
      for (const key of connected) {
        membership.set(key, id);
        for (const edge of nodes.get(key).relations) {
          connected.add(edge.from);
          connected.add(edge.to);
        }
      }
      groups.set(id, { roots: [], w: 0, h: 0 });
    }
    const group = groups.get(membership.get(id));
    group.roots.push(id);
    group.w += sizes.get(id).width + 100;
    group.h = Math.max(group.h, sizes.get(id).depth * 240);
  }

  const points = new Map();
  const area = [...groups.values()].reduce((sum, group) => sum + group.w * group.h, 0);
  // Keep two small trees side by side, without forcing a wide forest onto one line.
  const rowWidth = Math.max(1200, Math.sqrt(area * 1.8));
  let x = 0,
    y = 0,
    height = 0;
  for (const group of groups.values()) {
    if (x && x + group.w > rowWidth) {
      y += height + 80;
      x = height = 0;
    }
    for (const id of group.roots) {
      const { width } = sizes.get(id);
      points.set(id, { id, x: x + width / 2, y });
      x += width + 100;
    }
    x += 116;
    height = Math.max(height, group.h);
  }
  for (const p of points.values()) {
    const { children } = nodes.get(p.id);
    let left = p.x - children.reduce((sum, key) => sum + sizes.get(key).width, 0) / 2;
    for (const id of children) {
      const { width } = sizes.get(id);
      points.set(id, { id, x: left + width / 2, y: p.y + 240 });
      left += width;
    }
  }
  return { points };
}

export function worldGeometry({ points }) {
  const world = new Map();
  let minX = Infinity,
    maxX = -Infinity,
    maxY = 0;
  for (const p of points.values()) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  for (const p of points.values())
    world.set(p.id, { id: p.id, x: p.x - (minX + maxX) / 2, y: p.y - maxY / 2 });
  return {
    world,
    halfWidth: Math.max(220, (maxX - minX) / 2 + 130),
    halfHeight: maxY / 2 + 145,
  };
}

// Only an explicit fit or the initial view should depend on available space.
export function fitZoom(geometry, width, height) {
  const narrow = width < 600;
  const x = Math.max(50, width / 2 - (narrow ? 35 : 85));
  const y = Math.max(40, height / 2 - (narrow ? 23 : 42));
  return Math.min(x / geometry.halfWidth, y / geometry.halfHeight);
}

// Positions relative to the map centre at 100%, excluding HUD bands.
export function frameView(points, ids, width, height, minimum = 1, labelSpace = 0) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const id of ids) {
    const p = points.get(id);
    if (!p) continue;
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  if (!Number.isFinite(x0)) return null;
  const pad = Math.min(88, width / 4, height / 4);
  const padX = Math.min(width / 3, Math.max(pad, labelSpace));
  const zoom = Math.min(
    5,
    (width - 2 * padX) / Math.max(1, x1 - x0),
    (height - 2 * pad) / Math.max(1, y1 - y0),
  );
  if (zoom <= minimum) return { x: 0, y: 0, zoom: minimum };
  return { zoom, x: (-(x0 + x1) * zoom) / 2, y: (-(y0 + y1) * zoom) / 2 };
}

// Preserve the camera if possible. Otherwise zoom out only as much as the
// two endpoints need, then clamp the centre into the shared visible range.
export function pairView(camera, a, b, width, height) {
  const x = Math.max(12, width / 2 - Math.min(width * 0.3, 128));
  const y = Math.max(12, height / 2 - Math.min(height * 0.35, 136));
  const z = Math.max(
    0.1,
    Math.min(camera.zoom, (2 * x) / (Math.abs(a.x - b.x) || 1), (2 * y) / (Math.abs(a.y - b.y) || 1)),
  );
  function offset(axis, room) {
    const min = Math.min(a[axis], b[axis]) * z;
    const max = Math.max(a[axis], b[axis]) * z;
    return Math.max(-room - min, Math.min(room - max, (camera[axis] * z) / camera.zoom));
  }
  return { x: offset('x', x), y: offset('y', y), zoom: z, branch: null };
}

// Reveal the node and its measured label without recentering the map.
export function revealShift(p, origin, width, top, bottom) {
  const r = p.hit / 2 + 13,
    c = p.caption;
  function shift(x, offset, lo, hi, label, half) {
    const start = Math.min(x - r, label - half) + offset,
      end = Math.max(x + r, label + half) + offset;
    if (end - start > hi - lo) return (lo + hi) / 2 - x - offset;
    return Math.max(lo - start, Math.min(0, hi - end));
  }
  return {
    dx: shift(p.x, origin.x, 8, width - 8, c?.cx ?? p.x, c?.dx ?? 0),
    dy: shift(p.y, origin.y, top, bottom, c?.cy ?? p.y, c?.dy ?? 0),
  };
}

// Return the smallest translation that keeps one complete hit target
// visible. Independent x/y limits could leave an empty corner.
export function correction(points, width, top, bottom) {
  let best = null,
    dist = Infinity;
  for (const p of points.values()) {
    const m = Math.min(Math.max(16, p.r + 3), width / 2, (bottom - top) / 2);
    const dx = Math.max(m, Math.min(width - m, p.x)) - p.x;
    const dy = Math.max(top + m, Math.min(bottom - m, p.y)) - p.y;
    if (!dx && !dy) return null;
    if (dx * dx + dy * dy < dist) {
      best = { dx, dy };
      dist = dx * dx + dy * dy;
    }
  }
  return best;
}

export function neighbor(points, id, key) {
  const axis = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  const origin = points.get(id);
  if (!axis || !origin) return;
  let best,
    score = Infinity;
  for (const p of points.values()) {
    const x = p.x - origin.x,
      y = p.y - origin.y;
    const forward = x * axis[0] + y * axis[1];
    if (forward <= 0) continue;
    const cost = Math.hypot(x, y) + 2 * Math.abs(y * axis[0] - x * axis[1]);
    if (cost < score) {
      best = p.id;
      score = cost;
    }
  }
  return best;
}

// A local projection of a single parent and its immediate children.
// Keep the real order and allow panning when the branch is very tall.
export function branchPoints(model, owner, w, room) {
  const node = model.nodes.get(owner),
    keys = node.children;
  const gap = Math.max(74, Math.min(110, (room - 56) / Math.max(1, keys.length - 1)));
  const mid = (keys.length - 1) / 2;
  const points = new Map([[owner, { id: owner, x: -w * 0.29, y: 0, r: Math.min(54, w * 0.145) }]]);
  keys.forEach((id, i) => {
    const offset = mid ? (i - mid) / mid : 0;
    points.set(id, { id, x: w * (0.055 - 0.04 * offset ** 2), y: (i - mid) * gap, r: 21 });
  });
  return points;
}
