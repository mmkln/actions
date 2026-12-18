import * as DependencyLayout from './layout.js';
const tau = 2 * Math.PI;
const gold = '#ffd786';
export const icons = {
  ready: 'M10 2 L18 10 10 18 2 10Z M10 7L13 10 10 13 7 10Z',
  locked: 'M4.5 9H15.5V18H4.5Z M6.5 9V6A3.5 3.5 0 0 1 13.5 6V9 M10 13V14',
  closed: 'M4 10H16',
  done: 'M3 10L8 15 17 5',
  group: 'M10 1.5L18.5 7 10 12.5 1.5 7Z M1.5 12L10 17.5 18.5 12',
  arrow: 'M2 10H18 M12 4L18 10 12 16',
  block: 'M2 10H16 M16 3V17',
};
let paths;
function drawStar(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 8; i++) {
    const length = i % 2 ? r * 0.68 : r;
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? '#a7783c' : '#ffe7a2';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -length);
      ctx.lineTo(r * 0.115 * side, -r * 0.25);
      ctx.closePath();
      ctx.fill();
    }
    ctx.rotate(tau / 8);
  }
  ctx.restore();
}

function circle(ctx, x, y, r, stroke, width = 1, fill = null) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function light(ctx, x, y, r, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// Cache the star field separately so panning does not regenerate noise.
function backdrop(width, height, ratio) {
  const sky = document.createElement('canvas');
  sky.width = width * ratio;
  sky.height = height * ratio;
  const c = sky.getContext('2d');
  c.scale(ratio, ratio);
  let seed = 9421;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (width * height) / 640; i++) {
    const x = random() * width,
      y = random() * height;
    c.globalAlpha = 0.06 + random() * 0.28;
    if (i % 97 === 0) {
      light(c, x, y, 8, '#9fcbff70');
      drawStar(c, x, y, 3.8);
    } else {
      c.fillStyle = i % 5 ? '#a4c4ed' : '#ffd486';
      const s = 0.45 + random() * 0.9;
      c.fillRect(x, y, s, s);
    }
  }
  return sky;
}

function dial(ctx, center, points, layout, unit) {
  ctx.save();
  ctx.translate(center.x, center.y);
  const colors = ['#b8753028', '#326db92b', '#3775652b', '#83406929', '#6951ac27'];
  const size = unit * layout.size;
  let branch = 0;
  for (const p of points.values()) {
    if (p.level !== 1) continue;
    light(
      ctx,
      (p.x - center.x) * 1.24,
      (p.y - center.y) * 1.24,
      Math.min(size * 0.8, 430, 2000 / layout.points.size + 45),
      colors[branch++ % colors.length],
    );
  }
  ctx.save();
  ctx.scale(unit, unit);
  ctx.lineWidth = 0.85 / unit;
  const outer = layout.size * 1.08;
  circle(ctx, 0, 0, outer, '#b2cadd20', ctx.lineWidth);
  ctx.setLineDash([1 / unit, 5 / unit]);
  for (const r of layout.radii.slice(1)) circle(ctx, 0, 0, r, '#fbd29854', ctx.lineWidth);
  ctx.setLineDash([]);
  ctx.restore();

  ctx.restore();
}

function socket(ctx, p, focus, onRoute, dim) {
  const { x, y, r, hub, state, selected } = p;
  const ink = dim
    ? '#94a9c5'
    : onRoute && state !== 'done'
      ? gold
      : { ready: gold, done: '#aeffcd', locked: '#becce0', closed: '#a2aec3', group: '#d0dced' }[state];
  const fill = { ready: '#523911', done: '#174334', locked: '#202c40', closed: '#1c2330', group: '#0b1321' }[
    state
  ];
  const trim = selected || onRoute ? gold : state === 'locked' ? '#8c9fb8' : ink;
  if (!dim && (selected || focus || state === 'ready'))
    light(ctx, x, y, r * 2.35, focus ? '#ffbd4f66' : '#ffbc4c32');
  if (focus && !selected) circle(ctx, x, y, r + 3, onRoute ? gold : '#d4e4ff', 1.3);
  if (selected) circle(ctx, x, y, r + 3.5, gold, 1.6);
  const shade = ctx.createLinearGradient(x, y - r, x, y + r);
  shade.addColorStop(0, dim || onRoute || hub ? '#1c2a42' : fill);
  shade.addColorStop(1, hub ? '#070e1c' : '#0a1221');
  circle(ctx, x, y, r, trim, onRoute || hub ? 1.65 : 1.35, shade);
  if (p.textOnly) return;
  ctx.save();
  ctx.translate(x, y + (p.inside ? -r * 0.37 : 0));
  const s = (p.inside ? r * 0.54 : Math.min(r * (state === 'locked' ? 1.35 : 1.16), 26)) / 20;
  ctx.scale(s, s);
  ctx.translate(-10, -10);
  ctx.strokeStyle = selected && state === 'locked' ? '#ff907f' : ink;
  ctx.lineWidth = hub && r > 14 ? 1.35 : 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (state === 'ready') {
    ctx.fillStyle = ink;
    ctx.fill(paths.ready, 'evenodd');
  } else ctx.stroke(paths[state]);
  ctx.restore();
}

// Sequence arrows follow a short arc around their parent. Cross-links
// curve away from other nodes and terminate in a bar at the blocked end.
function edgePath(a, b, type, points, center) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const control = (bend) => ({ x: mid.x - (dy / len) * bend, y: mid.y + (dx / len) * bend });
  function path(c) {
    const t0 = Math.atan2(c.y - a.y, c.x - a.x),
      t1 = Math.atan2(b.y - c.y, b.x - c.x);
    const end = b.r + (type === 'decomposition' ? 0 : b.selected ? 6 : 2);
    const start = a.r + (a.selected ? 4 : 0);
    return {
      x: a.x + Math.cos(t0) * start,
      y: a.y + Math.sin(t0) * start,
      c,
      ex: b.x - Math.cos(t1) * end,
      ey: b.y - Math.sin(t1) * end,
      t1,
    };
  }
  if (type === 'decomposition') return path(mid);
  const tight = len - a.r - b.r < 21;
  if (!tight && type === 'sequence' && len < Math.hypot(a.x - center.x, a.y - center.y) * 1.5) {
    const side = Math.sign(dx * (mid.y - center.y) - dy * (mid.x - center.x));
    return path(control(side * len * 0.12));
  }
  let best,
    score = Infinity;
  for (const bend of tight ? [0.85, -0.85, 1.15, -1.15] : [0.15, -0.15, 0.42, -0.42, 0.73, -0.73]) {
    const c = control(bend * len);
    let cost = Math.abs(bend);
    for (const p of [center, ...points.values()]) {
      if (p === a || p === b) continue;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len)));
      const x = a.x + t * dx + 2 * t * (1 - t) * (c.x - mid.x);
      const y = a.y + t * dy + 2 * t * (1 - t) * (c.y - mid.y);
      if (Math.hypot(p.x - x, p.y - y) < p.r + 8) cost += 1;
    }
    if (cost < score) {
      best = c;
      score = cost;
    }
    if (cost === Math.abs(bend)) break;
  }
  return path(best);
}

function link(ctx, line, type, active, resolved, dim, preview) {
  const { x, y, c, ex, ey, t1 } = line;
  const block = type === 'blocking',
    seq = type === 'sequence';
  const color = dim
    ? '#8297b2'
    : block
      ? resolved
        ? '#9ab2a5'
        : '#ff8873'
      : preview
        ? gold
        : seq
          ? active
            ? '#ffd078'
            : '#dfc38d'
          : active
            ? '#d1dae9'
            : '#849ab6';
  ctx.save();
  ctx.globalAlpha = (active || block ? 1 : seq ? 0.77 : 0.58) * (dim ? 0.35 : 1);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(c.x, c.y, ex, ey);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = preview ? 2.5 : active ? 1.9 : 1.25;
  if (block) ctx.setLineDash([4, 3]);
  if (!dim && preview && seq) {
    ctx.shadowColor = '#ffc45277';
    ctx.shadowBlur = 5;
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(ex, ey);
  ctx.rotate(t1);
  if (seq) {
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.lineTo(-6, -3.5);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(-6, 3.5);
    ctx.closePath();
    ctx.fill();
  } else if (block) {
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();
  }
  ctx.restore();
}

function caption(ctx, p, font, limit, rows = 2) {
  ctx.font = font;
  const measure = (s) => ctx.measureText(s).width;
  const lines = [];
  let line = '';
  for (const word of p.name.split(/\s+/)) {
    if (line && measure(line + ' ' + word) > limit) {
      lines.push(line);
      line = '';
    }
    line += (line ? ' ' : '') + word;
  }
  lines.push(line);
  if (lines.length > rows) lines.splice(rows - 1, lines.length, lines.slice(rows - 1).join(' '));
  for (let i = 0; i < lines.length; i++) {
    if (measure(lines[i]) <= limit) continue;
    let lo = 0,
      hi = lines[i].length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (measure(lines[i].slice(0, mid) + '…') <= limit) lo = mid;
      else hi = mid - 1;
    }
    lines[i] = lines[i].slice(0, lo) + '…';
  }
  return { text: lines.join('\n'), width: Math.max(...lines.map(measure)), rows: lines.length };
}

// Lay out every caption relative to its socket, including off-screen ones.
// The viewport clips the result, but never changes the placement.
function labels(ctx, points, edges, buttons, style, branch, selected, center) {
  const { small, fontSize, limit } = style;
  const occupied = [];
  function reserve(x, y, width, height) {
    occupied.push({ x, y, w: width / 2 + 3, h: height / 2 + 2 });
  }
  const crowd = [...points.values()];
  if (center) reserve(center.x, center.y, center.r * 2, center.r * 2);
  for (const p of crowd) reserve(p.x, p.y, p.hit, p.hit);
  // Try several line breaks and positions before dropping a caption.
  // Label the most constrained sockets first. Hover must never move
  // other captions away from the cursor.
  const tracks = [];
  for (const { line: l } of edges) {
    for (let i = 1; i < 12; i++) {
      const t = i / 12,
        k = 1 - t;
      tracks.push({
        x: k * k * l.x + 2 * k * t * l.c.x + t * t * l.ex,
        y: k * k * l.y + 2 * k * t * l.c.y + t * t * l.ey,
      });
    }
  }
  const conflicts = ({ cx, cy, dx, dy }) =>
    occupied.some((b) => Math.abs(b.x - cx) < dx + b.w && Math.abs(b.y - cy) < dy + b.h);
  const entries = [];
  for (const p of crowd) {
    const button = buttons.get(p.id),
      title = button.firstChild;
    const { x, y, r } = p;
    const touch = p.hit;
    button.style.cssText =
      'left:' +
      (x - touch / 2) +
      'px;top:' +
      (y - touch / 2) +
      'px;width:' +
      touch +
      'px;height:' +
      touch +
      'px';
    button.setAttribute('aria-pressed', p.id === selected);
    const size = p.inside ? Math.max(11, Math.floor(r * 0.27)) : fontSize;
    const lineHeight = size + 2;
    const font =
      (p.hub || p.id === selected ? 650 : 500) +
      ' ' +
      size +
      'px/' +
      lineHeight +
      "px 'Segoe UI', sans-serif";
    const options = [];
    if (p.inside) {
      const cap = caption(ctx, p, font, r * 1.75);
      if (!cap.text.includes('…')) options.push({ cx: x, cy: y + r * 0.25, text: cap.text });
      else p.inside = false;
    }
    const pad = touch / 2 + (p.id === selected ? 13 : 6);
    if (!p.inside) {
      const formats = [
        [limit, 2],
        [size * 6.2, 2],
      ];
      const outerSpace = Math.floor(style.extentX - Math.abs(x) - pad - 3);
      if (!branch && outerSpace >= 42 && outerSpace < limit) {
        if (outerSpace < size * 6.2) formats.push([outerSpace, 2]);
        formats.push([outerSpace, 1]);
      }
      for (const [width, rows] of formats) {
        const cap = caption(ctx, p, font, width, rows);
        const dx = cap.width / 2,
          dy = (cap.rows * lineHeight) / 2;
        const positions = [
          [0, pad + dy, 0],
          [0, -pad - dy, 1],
          [pad + dx, 0, 2],
          [-pad - dx, 0, 2],
        ];
        for (const v of [-1, 1])
          for (const u of [-1, 1]) {
            positions.push(
              [u * (dx + pad * 0.65), v * (dy + pad * 0.65), 7],
              [u * dx * 0.68, v * (pad + dy), 5],
              [u * (pad + dx), v * dy, 6],
            );
          }
        for (const [ox, oy, base] of positions) {
          // Keep the entire label on the dial at Fit. A clamped candidate
          // must still clear all node targets and higher-priority labels.
          const room = Math.max(0, style.extentX - dx);
          const cx = branch ? x + ox : Math.max(-room, Math.min(room, x + ox));
          const cy = y + oy;
          const candidate = { cx, cy, dx, dy, text: cap.text };
          if (conflicts(candidate)) continue;
          let score =
            base + (width < limit ? 5 : 0) + (cap.text.includes('…') ? 16 : 0) + (rows === 1 ? 10 : 0);
          // Prefer inward-facing captions at the edge of the full map.
          if (!branch && (Math.abs(cx) + dx > style.extentX || Math.abs(cy) + dy > style.extentY))
            score += 50;
          if (branch && ox > 0 && !oy) score -= 14;
          for (const t of tracks) {
            if (Math.abs(t.x - cx) < dx + 1 && Math.abs(t.y - cy) < dy + 1) score += 3;
          }
          options.push({ ...candidate, score });
        }
        if (
          outerSpace >= limit &&
          (cap.width <= size * 6.2 || (options.length > 9 && !cap.text.includes('…')))
        )
          break;
      }
      options.sort((a, b) => a.score - b.score);
    }
    entries.push({ p, title, font, options, touch });
  }
  entries.sort(
    (a, b) =>
      Number(b.p.selected) - Number(a.p.selected) ||
      b.p.priority - a.p.priority ||
      Number(b.p.root) - Number(a.p.root) ||
      a.options.length - b.options.length,
  );
  for (const { p, title, font, options, touch } of entries) {
    let best = p.inside ? options[0] : options.find((option) => !conflicts(option));
    if (!best && small && p.root && p.r >= 25) {
      if (p.state === 'group') {
        p.textOnly = true;
        best = { cx: p.x, cy: p.y, text: caption(ctx, p, font, p.r * 1.73).text };
      }
    }
    if (best && !p.inside && !p.textOnly) reserve(best.cx, best.cy, best.dx * 2, best.dy * 2);
    title.hidden = !best;
    p.shortLabel = !best || best.text.includes('…');
    if (!best) continue;
    if (best.dx) p.caption = best;
    if (title.textContent !== best.text) title.textContent = best.text;
    title.style.cssText =
      'left:' +
      (touch / 2 + best.cx - p.x) +
      'px;top:' +
      (touch / 2 + best.cy - p.y) +
      'px;font:' +
      font +
      ';color:' +
      (p.selected ? gold : p.state === 'locked' ? '#dce4ef' : '#f4f7ff');
  }
}

export function createMap(get, onSelect, onViewChange) {
  paths ??= Object.fromEntries(Object.entries(icons).map(([key, path]) => [key, new Path2D(path)]));
  const canvas = get('surface').querySelector('canvas');
  const container = get('nodes');
  const ctx = canvas.getContext('2d');
  const buttons = new Map();
  const tip = get('action-label');
  const camera = { zoom: 1, x: 0, y: 0, branch: null };
  let model, layout, info, focus, sky, points, frame, revealId;
  // Scene coordinates are CSS pixels at the current zoom, relative to the map centre.
  // origin is the translation actually drawn, even if another frame is pending.
  let scene = null,
    recoverView = false;
  const origin = { x: 0, y: 0 };
  const phone = matchMedia('(max-width: 599px)');
  const compact = () => phone.matches;
  const minZoom = 0.1,
    maxZoom = 12;
  const snapshot = () => ({ ...camera, width: canvas.clientWidth, height: canvas.clientHeight });
  function restore(view) {
    if (!view || ![view.x, view.y, view.zoom].every(Number.isFinite)) return fit();
    // A desktop camera restored into a phone viewport can hide the selection.
    if (canvas.clientWidth < view.width || canvas.clientHeight < view.height) return fit();
    const owner = model.nodes.get(view.branch);
    if (
      view.branch &&
      (!owner?.children.length || (owner.id !== info.node.id && owner.id !== info.node.parent))
    )
      return fit();

    Object.assign(camera, {
      zoom: Math.min(maxZoom, Math.max(minZoom, view.zoom)),
      x: view.x,
      y: view.y,
      branch: view.branch || null,
    });
    recoverView = true;
    revealId = null;
    render();
  }
  function viewport(h) {
    const top = Math.min(compact() ? 58 : 64, h / 3);
    return { top, bottom: h - top, mid: h / 2 };
  }
  const mini = get('overview');
  let projection, flight, highlight, miniView, miniDrag;
  function fullZoom(w, h) {
    if (!projection || !w || !h) return 1;
    const { top, bottom } = viewport(h);
    return Math.max(minZoom, Math.min(maxZoom, DependencyLayout.fitZoom(projection, w, bottom - top)));
  }

  function focusView(n, mode) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      { top, bottom } = viewport(h);
    const ids =
      mode === 'branch'
        ? model.branchIds(n.id)
        : [n.id, n.parent, ...n.incoming.map((e) => e.from), ...n.outgoing.map((e) => e.to)];
    const labelSpace = mode === 'branch' ? (scene?.style.limit || 133) + 50 : 0;
    const target = DependencyLayout.frameView(projection.world, ids, w, bottom - top, minZoom, labelSpace);
    if (!target) return;
    revealId = highlight = focus = null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) Object.assign(camera, target);
    else flight = { start: performance.now(), from: { ...camera }, target };
    render();
  }

  function advance(now) {
    const { start, from, target } = flight;
    const t = Math.min(1, Math.max(0, (now - start) / 350));
    const ease = t * t * (3 - 2 * t);
    for (const key of ['x', 'y', 'zoom']) camera[key] = from[key] + (target[key] - from[key]) * ease;
    if (t < 1) render();
    else flight = null;
  }

  function overview(world, w, h, top, bottom, ratio) {
    const z = camera.zoom;
    const clipped = () =>
      Array.from(points.values()).some(
        (p) =>
          p.x + origin.x - p.r < 0 ||
          p.x + origin.x + p.r > w ||
          p.y + origin.y - p.r < top ||
          p.y + origin.y + p.r > bottom,
      );
    mini.hidden =
      !!camera.branch || w < 600 || h < 430 || z <= 1.5 * fullZoom(w, h) || (!miniDrag && !clipped());
    if (mini.hidden) {
      miniView = null;
      return;
    }
    const mw = mini.clientWidth,
      mh = mini.clientHeight;
    if (mini.width !== Math.round(mw * ratio) || mini.height !== Math.round(mh * ratio)) {
      mini.width = Math.round(mw * ratio);
      mini.height = Math.round(mh * ratio);
    }
    const c = mini.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, mw, mh);
    const k = Math.min((mw - 12) / (2 * projection.halfWidth), (mh - 12) / (2 * projection.halfHeight));
    c.translate(mw / 2, mh / 2);
    c.strokeStyle = '#748db0';
    c.lineWidth = 0.85;
    c.beginPath();
    for (const p of world.values()) {
      const parent = world.get(model.nodes.get(p.id).parent);
      if (!parent) continue;
      c.moveTo(parent.x * k, parent.y * k);
      c.lineTo(p.x * k, p.y * k);
    }
    c.stroke();
    for (const p of world.values()) {
      const chosen = p.id === info.node.id;
      circle(c, p.x * k, p.y * k, chosen ? 3 : 1.4, null, 0, chosen ? gold : '#b2c5e0');
    }
    const x = (-camera.x * k) / z,
      y = (-camera.y * k) / z,
      dx = (w * k) / (2 * z),
      dy = ((bottom - top) * k) / (2 * z);
    miniView = { k, x, y, dx, dy };
    c.fillStyle = '#ffcc661a';
    c.strokeStyle = gold;
    c.lineWidth = 1.3;
    c.fillRect(x - dx, y - dy, 2 * dx, 2 * dy);
    c.strokeRect(x - dx, y - dy, 2 * dx, 2 * dy);
  }
  function miniPointer(e) {
    const rect = mini.getBoundingClientRect();
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
  }
  function panMini(e) {
    if (!miniView || miniDrag?.id !== e.pointerId) return;
    const p = miniPointer(e);
    camera.x = ((miniDrag.dx - p.x) * camera.zoom) / miniView.k;
    camera.y = ((miniDrag.dy - p.y) * camera.zoom) / miniView.k;
    render();
  }
  mini.addEventListener('pointerdown', (e) => {
    if (!miniView || miniDrag || e.button !== 0) return;
    const p = miniPointer(e),
      { x, y, dx, dy } = miniView;
    const inside = Math.abs(p.x - x) <= dx && Math.abs(p.y - y) <= dy;
    flight = revealId = highlight = null;
    miniDrag = { id: e.pointerId, dx: inside ? p.x - x : 0, dy: inside ? p.y - y : 0 };
    mini.setPointerCapture(e.pointerId);
    panMini(e);
  });
  mini.addEventListener('pointermove', panMini);
  mini.addEventListener('lostpointercapture', () => {
    miniDrag = null;
    render();
  });

  function preview(id) {
    focus = id;
    highlight = null;
    if (id && !compact() && info && model.nodes.has(id)) {
      const hovered = id === info.node.id ? info : model.trace(id);
      const route = info.route(id);
      const visible = new Set([
        ...info.chain,
        ...info.path,
        ...route,
        ...hovered.related,
        ...model.branchIds(id),
      ]);
      for (const edge of hovered.node.outgoing) visible.add(edge.to);
      highlight = { visible, route };
    }
    render();
  }

  function prepareScene(z, branch, style) {
    const center = { x: 0, y: 0 },
      selected = info.node.id;
    const scale = Math.min(1.25, Math.max(0.55, 1.15 * Math.sqrt(z)));
    const base = projection.unit * z;
    center.r = 4;
    points = new Map();
    const geometry = branch ? DependencyLayout.branchPoints(model, branch, 360, 420) : projection.world;
    const steps = new Set([...info.steps, ...info.unlocks]);
    for (const [id, btn] of buttons) btn.hidden = !geometry.has(id);
    for (const p of geometry.values()) {
      const node = model.nodes.get(p.id);
      const hub = node.children.length > 0;
      const arc = p.span * (p.r || 1) * base;
      const target = hub ? (node.parent ? 27 : 55) : 16;
      const r = branch
        ? p.r * Math.min(1.16, Math.sqrt(z))
        : Math.max(
            5,
            Math.min(target * scale, Math.max(arc * 0.39, 9 * z), base * (hub && !node.parent ? 0.72 : 0.38)),
          );
      const priority = info.required.has(p.id) ? 3 : info.chain.has(p.id) ? 2 : steps.has(p.id) ? 1 : 0;
      points.set(p.id, {
        ...p,
        x: p.x * z,
        y: p.y * z,
        r,
        hit: Math.max(branch ? 44 : 26, 2 * r),
        hub,
        root: hub && !node.parent,
        inside: hub && r >= 39,
        name: node.action.title,
        state: node.state,
        selected: p.id === selected,
        priority,
      });
    }
    const edges = [];
    function edge(a, b, type, hot) {
      const from = points.get(a),
        to = points.get(b);
      if (!from || !to) return;
      edges.push({
        a,
        b,
        type,
        line: edgePath(from, to, type, points, center),
        hot,
        resolved: from.state === 'done',
      });
    }
    for (const n of model.nodes.values()) {
      if (n.parent)
        edge(
          n.parent,
          n.id,
          'decomposition',
          n.parent === selected || n.id === selected || info.path.includes(n.id),
        );
      for (const rel of n.incoming)
        edge(rel.from, n.id, rel.type, info.causes.has(rel) || n.id === selected || rel.from === selected);
    }
    edges.sort((a, b) => Number(a.hot) - Number(b.hot));
    style.extentX = projection.halfWidth * z + (style.small ? 30 : 80);
    style.extentY = projection.halfHeight * z + (style.small ? 18 : 37);
    labels(ctx, points, edges, buttons, style, branch, selected, layout.multi && !branch ? center : null);
    get('scale').textContent = Math.round(z * 100) + '%';
    get('minus').disabled = z <= minZoom;
    get('plus').disabled = z >= maxZoom;
    return { info, z, branch, style, center, base, edges };
  }

  function positionScene(w, top, bottom, mid) {
    origin.x = w / 2 + camera.x;
    origin.y = mid + camera.y;
    const p = points.get(revealId);
    revealId = null;
    let shift;
    if (p) {
      shift = DependencyLayout.revealShift(p, origin, w, top, bottom);
    } else if (recoverView) {
      // Only repair an unusable saved view. A manual pan must never snap back.
      const projected = Array.from(points.values(), (v) => ({
        x: v.x + origin.x,
        y: v.y + origin.y,
        r: v.r,
      }));
      shift = DependencyLayout.correction(projected, w, top, bottom);
    }
    recoverView = false;
    if (shift) {
      camera.x += shift.dx;
      camera.y += shift.dy;
      origin.x += shift.dx;
      origin.y += shift.dy;
    }
    container.style.transform = `translate3d(${origin.x}px,${origin.y}px,0)`;
  }

  function showName(w, top, bottom) {
    const p = points.get(focus);
    if (!p) {
      tip.hidden = true;
      return;
    }
    const x = origin.x + p.x,
      y = origin.y + p.y,
      c = p.caption;
    const clipped =
      c &&
      (Math.abs(origin.x + c.cx - w / 2) + c.dx > w / 2 ||
        origin.y + c.cy - c.dy < top ||
        origin.y + c.cy + c.dy > bottom);
    tip.hidden = (!clipped && !p.shortLabel) || x < 0 || x > w || y < 0 || y > bottom + top;
    if (tip.hidden) return;
    if (tip.textContent !== p.name) tip.textContent = p.name;
    const tw = tip.offsetWidth,
      th = tip.offsetHeight,
      gap = p.r + 10;
    tip.style.left = Math.max(8, Math.min(x - tw / 2, w - tw - 8)) + 'px';
    tip.style.top = (y - gap - th >= top ? y - gap - th : y + gap) + 'px';
  }

  function draw(now) {
    frame = null;
    if (!info) return;
    if (flight) advance(now);
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      ratio = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1));
    if (!w || !h) return;
    const small = compact();
    const branch = camera.branch;
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (!sky || canvas.width !== width || canvas.height !== height) {
      // Without the stylesheet the canvas sizes its parent. Multiplying
      // that intrinsic size by DPR would trigger an endless resize loop.
      if (getComputedStyle(canvas).position !== 'absolute') return;
      canvas.width = width;
      canvas.height = height;
      sky = backdrop(w, h, ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sky, 0, 0, w, h);
    const { top, bottom, mid } = viewport(h);
    const z = camera.zoom;
    // Text size follows the window breakpoint, not the sidebar or camera.
    const fontSize = branch ? 14 : small ? 11 : window.innerWidth < 970 || model.nodes.size > 36 ? 13 : 14;
    const limit = branch ? Math.max(86, w * 0.44 - 45) : small ? 92 : fontSize * 9.5;
    if (
      !scene ||
      scene.info !== info ||
      scene.z !== z ||
      scene.branch !== branch ||
      scene.style.small !== small ||
      scene.style.fontSize !== fontSize ||
      scene.style.limit !== limit
    ) {
      scene = prepareScene(z, branch, { small, fontSize, limit });
    }
    positionScene(w, top, bottom, mid);
    showName(w, top, bottom);
    ctx.save();
    ctx.translate(origin.x, origin.y);
    if (!branch) dial(ctx, scene.center, points, layout, scene.base);
    const visible = highlight?.visible ?? (info.node.state === 'locked' ? info.related : null);
    const routeToTarget = highlight?.route.has(info.node.id);
    for (const e of scene.edges) {
      const dim = visible && (!visible.has(e.a) || !visible.has(e.b));
      const route = highlight && highlight.route.has(e.a) && highlight.route.has(e.b);
      const active = e.hot && (!highlight || e.type !== 'decomposition' || route);
      link(ctx, e.line, e.type, active || route, e.resolved, dim, route);
    }
    for (const p of points.values()) {
      const dim = visible && !visible.has(p.id);
      const onRoute = info.chain.has(p.id) || (routeToTarget && highlight.route.has(p.id));
      if (scene.highlight !== highlight) {
        const label = buttons.get(p.id).firstChild;
        label.style.opacity = dim ? (highlight ? '.52' : '.72') : '';
        label.classList.toggle('preview', p.id === focus && !!highlight);
      }
      ctx.globalAlpha = dim ? (highlight ? 0.54 : 0.72) : 1;
      socket(ctx, p, p.id === focus, onRoute, dim);
    }
    scene.highlight = highlight;
    ctx.restore();
    overview(projection.world, w, h, top, bottom, ratio);
    if (!flight) onViewChange(snapshot());
  }
  function render() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function fit() {
    flight = focus = highlight = null;
    Object.assign(camera, {
      zoom: fullZoom(canvas.clientWidth, canvas.clientHeight),
      x: 0,
      y: 0,
      branch: null,
    });
    revealId = null;
    render();
  }
  function hit(event, fallback) {
    if (!points) return fallback;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - origin.x,
      y = event.clientY - rect.top - origin.y;
    let nearest = fallback,
      distance = Infinity;
    for (const p of points.values()) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= p.hit / 2 && d < distance) {
        nearest = p.id;
        distance = d;
      }
    }
    return nearest;
  }
  function clear() {
    scene = null;
    recoverView = false;
    model = layout = info = points = focus = revealId = projection = miniDrag = miniView = null;
    mini.hidden = tip.hidden = true;
    buttons.clear();
    container.replaceChildren();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    fit();
  }
  function show(data, selection, view, mode = 'keep') {
    flight = highlight = focus = null;
    const initial = model !== data;
    if (model !== data) {
      scene = null;
      model = data;
      layout = DependencyLayout.layout(model);
      projection = DependencyLayout.worldGeometry(layout, model);
      buttons.clear();
      container.replaceChildren();
      focus = null;
      for (const id of model.order) {
        const n = model.nodes.get(id);
        const btn = document.createElement('button');
        btn.setAttribute('aria-label', n.action.title);
        btn.dataset.actionId = id;
        btn.append(document.createElement('span'));
        btn.addEventListener('click', (e) => {
          // At low zoom two enlarged touch targets can overlap.
          // A direct hit on a circle wins over adjoining labels.
          const nearest = e.detail ? hit(e, id) : id;
          if (nearest !== id) buttons.get(nearest).focus({ preventScroll: true });
          const expand = e.detail === 2 && !compact();
          const mode = model.nodes.get(nearest).children.length ? 'branch' : 'focus';
          onSelect(nearest, expand ? mode : 'keep');
        });
        const hover = (e) => {
          if (flight || pointers.size || e.pointerType === 'touch') return;
          const next = hit(e, id);
          if (next !== focus || (!highlight && !compact())) preview(next);
        };
        btn.addEventListener('pointerenter', hover);
        btn.addEventListener('pointermove', hover);
        btn.addEventListener('pointerleave', () => {
          focus = highlight = null;
          render();
        });
        btn.addEventListener('focus', () => {
          focus = id;
          if (btn.matches(':focus-visible')) {
            flight = null;
            revealId = id;
            preview(id);
          }
          render();
        });
        btn.addEventListener('keydown', (event) => {
          if (!event.key.startsWith('Arrow') || !points) return;
          event.preventDefault();
          const next = DependencyLayout.neighbor(points, id, event.key);
          buttons.get(next)?.focus({ preventScroll: true });
        });
        btn.addEventListener('blur', () => {
          focus = highlight = null;
          render();
        });
        buttons.set(id, btn);
        container.append(btn);
      }
      fit();
      points = null;
    }
    info = selection;
    if (view) return restore(view);
    const n = selection.node;
    if (!initial && (compact() || camera.branch)) {
      const branch = n.children.length ? n.id : camera.branch ? n.parent : null;
      if (branch !== camera.branch) {
        fit();
        camera.branch = branch;
        if (branch) camera.zoom = 1;
      }
    }
    if (!compact() && !camera.branch && (mode === 'branch' || mode === 'focus')) return focusView(n, mode);
    revealId = initial || mode === 'reveal' || compact() || camera.branch ? n.id : null;
    render();
  }
  function zoom(factor, x, y) {
    flight = highlight = focus = revealId = null;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (x === undefined) {
      const chosen = points?.get(info?.node.id);
      const sx = chosen && chosen.x + origin.x,
        sy = chosen && chosen.y + origin.y;
      x = chosen && sx >= 0 && sx <= w ? sx : w / 2;
      y = chosen && sy >= 0 && sy <= h ? sy : h / 2;
    }
    const next = Math.max(minZoom, Math.min(maxZoom, camera.zoom * factor));
    const change = 1 - next / camera.zoom;
    camera.x += (x - w / 2 - camera.x) * change;
    camera.y += (y - h / 2 - camera.y) * change;
    camera.zoom = next;
    render();
  }
  const surface = canvas.parentElement;
  const pointers = new Map();
  let moved = false;
  surface.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const bounds = canvas.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - bounds.left, e.clientY - bounds.top);
    },
    { passive: false },
  );
  surface.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    flight = highlight = revealId = null;
    if (!pointers.size) moved = false;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  surface.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    focus = highlight = null;
    moved = true;
    surface.setPointerCapture(e.pointerId);
    surface.classList.add('moving');
    const other = [...pointers.values()].find((p) => p !== prev);
    if (other) {
      const bounds = canvas.getBoundingClientRect();
      const length = Math.hypot(other.x - prev.x, other.y - prev.y);
      if (length > 0)
        zoom(
          Math.hypot(other.x - e.clientX, other.y - e.clientY) / length,
          (other.x + prev.x) / 2 - bounds.left,
          (other.y + prev.y) / 2 - bounds.top,
        );
    }
    camera.x += dx / (other ? 2 : 1);
    camera.y += dy / (other ? 2 : 1);
    prev.x = e.clientX;
    prev.y = e.clientY;
    render();
  });
  function release(e) {
    pointers.delete(e.pointerId);
    if (!pointers.size) surface.classList.remove('moving');
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  surface.addEventListener(
    'click',
    (e) => {
      if (moved && e.detail) e.stopPropagation();
    },
    true,
  );
  // Resizing or collapsing the panel only changes the clipping window.
  // Keep the same world point at its centre, including after a manual pan.
  const observer = new ResizeObserver(render);
  observer.observe(surface);
  function destroy() {
    observer.disconnect();
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    cancelAnimationFrame(frame);
  }
  return { show, fit, zoom, snapshot, clear, preview, destroy };
}
