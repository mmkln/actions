const turn = Math.PI * 2;

// Give each subtree a continuous sector. A chain shares one orbit,
// while a decomposition moves out by one orbit. No force simulation
// or changes in geometry when moving between selected actions.
export function layout(model) {
  const { roots, nodes, order, blocks = [] } = model;
  const points = new Map(),
    weights = new Map();
  for (let i = order.length - 1; i >= 0; i--) {
    const n = nodes.get(order[i]);
    weights.set(n.id, n.children.length ? 0.6 + n.children.reduce((s, k) => s + weights.get(k), 0) : 1);
  }
  const multi = roots.length > 1;
  const depth = order.reduce((d, k) => Math.max(d, nodes.get(k).depth), 0) + Number(multi);
  const levels = Array.from({ length: depth + 1 }, () => []);
  const heads = [...roots];
  const reverse = new Set();
  // Keep cross-branch blockers close, preserving the order of real
  // top-level sequences. Reverse only the direction around the dial.
  if (blocks.length && !roots.some((k) => nodes.get(k).incoming.some((e) => e.type === 'sequence'))) {
    for (const e of blocks) {
      const a = nodes.get(e.to).root,
        b = nodes.get(e.from).root;
      if (a === b) continue;
      heads.splice(heads.indexOf(b), 1);
      heads.splice(heads.indexOf(a) + 1, 0, b);
      reverse.add(b);
    }
  }

  // Reserve room for small roots next to disproportionately deep ones.
  const rootWeight = (k) => Math.sqrt(weights.get(k));
  function distribute(keys, angle, spread, backwards, weight = (k) => weights.get(k)) {
    const total = keys.reduce((s, k) => s + weight(k), 0);
    let start = angle - spread / 2;
    for (const id of backwards ? [...keys].reverse() : keys) {
      const span = (spread * weight(id)) / total;
      const level = nodes.get(id).depth + Number(multi);
      const point = { id, level, angle: start + span / 2, span };
      points.set(id, point);
      levels[level].push(point);
      start += span;
    }
  }
  // Rotate the first sector away from the top-left search field.
  const first = heads.length
    ? (turn * rootWeight(heads[0])) / heads.reduce((s, k) => s + rootWeight(k), 0)
    : 0;
  const angle = heads.length <= 2 ? 0 : -Math.PI / 2 + 0.38;
  distribute(heads, angle + (turn - first) / 2, turn, false, rootWeight);
  for (const id of order) {
    const n = nodes.get(id);
    if (!n.children.length) continue;
    const p = points.get(id);
    const full = !p.level;
    const spread = full ? turn : Math.min(Math.PI * 1.32, p.span * 0.96);
    distribute(n.children, full ? Math.PI / 2 : p.angle, spread, reverse.has(n.root));
  }
  const radii = [0];
  for (let level = 1; level < levels.length; level++) {
    const row = levels[level].sort((a, b) => a.angle - b.angle);
    const gap = level === 1 ? 1.65 : level === 2 ? 1.35 : 1;
    let radius = radii[level - 1] + gap;
    // Grow crowded orbits instead of capping the number of actions.
    for (let i = 0; i < row.length; i++) {
      const arc = (row[(i + 1) % row.length].angle - row[i].angle + turn) % turn;
      if (arc > 0) radius = Math.max(radius, (level === 1 ? 1.1 : 0.52) / arc);
    }
    radii.push(radius);
  }
  for (const p of points.values()) {
    p.r = radii[p.level];
    p.x = Math.cos(p.angle) * p.r;
    p.y = Math.sin(p.angle) * p.r;
  }
  return { points, radii, multi, size: radii.at(-1) || 1 };
}

// World-space pass only. Each root keeps its sector and each depth keeps
// its radius. Never feed camera zoom or label measurements into this pass.
export function spreadOnOrbits(layout, model, sx, sy) {
  const points = new Map(layout.points),
    groups = new Map();
  for (const p of points.values()) {
    if (!p.level || (layout.multi && p.level === 1)) continue;
    const root = layout.points.get(model.nodes.get(p.id).root);
    if (!groups.has(root)) groups.set(root, new Map());
    const rows = groups.get(root);
    if (!rows.has(p.level)) rows.set(p.level, []);
    rows.get(p.level).push(p);
  }
  for (const [root, rows] of groups)
    for (const row of rows.values()) {
      if (row.length < 2) continue;
      row.sort((a, b) => a.angle - b.angle);
      const radius = row[0].r * Math.min(sx, sy);
      const span = layout.multi ? root.span : turn;
      const center = layout.multi ? root.angle : Math.PI / 2;
      // 26 px target plus 2 px clearance. Share limited space evenly.
      const step = Math.min(span / row.length, 2 * Math.asin(Math.min(1, 14 / radius)));
      function solve(step) {
        const lo = center - span / 2 + step / 2,
          hi = lo + Math.max(0, span - row.length * step);
        // Subtract i*step so the min-gap constraint becomes monotonicity.
        // Merge out-of-order runs (PAVA) to minimise squared displacement.
        const runs = [];
        row.forEach((p, i) => {
          runs.push({ mean: p.angle - i * step, size: 1 });
          while (runs.length > 1 && runs.at(-2).mean > runs.at(-1).mean) {
            const b = runs.pop(),
              a = runs.at(-1);
            a.mean = (a.mean * a.size + b.mean * b.size) / (a.size + b.size);
            a.size += b.size;
          }
        });
        let i = 0;
        const offsets = [];
        for (const { mean, size } of runs)
          for (let j = 0; j < size; j++, i++)
            offsets.push(Math.max(lo, Math.min(hi, mean)) + i * step - row[i].angle);
        return offsets;
      }
      // A dense branch may have no exact solution. Limit displacement
      // uniformly so even a saturated row cannot reverse its order.
      const limit = Math.PI / 36;
      let offsets = solve(step);
      if (offsets.some((d) => Math.abs(d) > limit)) {
        // Sacrifice the extra clearance before reducing the hit separation.
        offsets = solve(Math.min(step, 2 * Math.asin(Math.min(1, 13.3 / radius))));
      }
      const amount = limit / offsets.reduce((max, d) => Math.max(max, Math.abs(d)), limit);
      row.forEach((p, j) => {
        const angle = p.angle + offsets[j] * amount;
        points.set(p.id, { ...p, angle, x: p.r * Math.cos(angle), y: p.r * Math.sin(angle) });
      });
    }
  return points;
}

// At 100% use the same desktop-sized drawing for every viewport. A
// single unit for both axes preserves the angles and circular orbits.
export function worldGeometry(layout, model) {
  let rx = layout.size * 0.63,
    ry = rx;
  for (const p of layout.points.values()) {
    rx = Math.max(rx, Math.abs(p.x));
    ry = Math.max(ry, Math.abs(p.y));
  }
  const unit = Math.min(520 / rx, 380 / ry);
  const world = spreadOnOrbits(layout, model, unit, unit);
  for (const [id, p] of world) {
    rx = Math.max(rx, Math.abs(p.x));
    ry = Math.max(ry, Math.abs(p.y));
    world.set(id, { ...p, x: p.x * unit, y: p.y * unit });
  }
  return { world, unit, halfWidth: rx * unit, halfHeight: ry * unit };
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
