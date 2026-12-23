const tau = 2 * Math.PI;
export const gold = '#ffd786';
export const ice = '#bce4fa';
export const icons = {
  link: 'M8 12l4-4 M7.5 6.5l2-2a4.25 4.25 0 0 1 6 6l-2 2 M12.5 13.5l-2 2a4.25 4.25 0 0 1-6-6l2-2',
  requirement: 'M10 1.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17 M10 5.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9 M10 9.5v1',
  achievement: 'M10 1.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17 M6 10l3 3 5-6',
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

export function circle(ctx, x, y, r, stroke, width = 1, fill = null) {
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
export function backdrop(width, height, ratio) {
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

export function dial(ctx, center, points, layout, unit) {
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

export function socket(ctx, p, focus, onRoute, dim) {
  paths ??= Object.fromEntries(Object.entries(icons).map(([key, path]) => [key, new Path2D(path)]));
  const { x, y, r, hub, state, selected, accent = gold } = p;
  const ink = dim
    ? '#94a9c5'
    : onRoute && state !== 'done'
      ? accent
      : { ready: gold, done: '#aeffcd', locked: '#becce0', closed: '#a2aec3', group: '#d0dced',
          requirement: ice, achievement: '#c4d2e7' }[state];
  const fill = { ready: '#523911', done: '#174334', locked: '#202c40', closed: '#1c2330', group: '#0b1321', requirement: '#174968' }[
    state
  ];
  const trim = selected || onRoute ? accent : state === 'locked' ? '#8c9fb8' : ink;
  if (!dim && accent === ice && (selected || focus || onRoute))
    light(ctx, x, y, r * 2.45, focus || selected ? '#65caff75' : '#62c1ff40');
  else if (!dim && (selected || focus || state === 'ready'))
    light(ctx, x, y, r * 2.35, focus ? '#ffbd4f66' : '#ffbc4c32');
  if (focus && !selected) circle(ctx, x, y, r + 3, onRoute ? accent : '#d4e4ff', 1.3);
  if (selected) circle(ctx, x, y, r + 3.5, accent, 1.6);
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
export function edgePath(a, b, type, points, center) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1;
  const structural = type === 'decomposition' || type === 'membership';
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const control = (bend) => ({ x: mid.x - (dy / len) * bend, y: mid.y + (dx / len) * bend });
  function path(c) {
    const t0 = Math.atan2(c.y - a.y, c.x - a.x),
      t1 = Math.atan2(b.y - c.y, b.x - c.x);
    const end = b.r + (structural ? 0 : b.selected ? 6 : 2);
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
  if (structural) return path(mid);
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

export function link(ctx, line, type, active, resolved, dim, preview) {
  const { x, y, c, ex, ey, t1 } = line;
  const block = type === 'blocking',
    seq = type === 'sequence' || type === 'prerequisite';
  const color = dim
    ? '#8297b2'
    : type === 'prerequisite' ? (active || preview ? ice : '#7fc8f5')
    : type === 'membership' ? '#849ab6'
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
    ctx.shadowColor = type === 'prerequisite' ? '#7ad6ff88' : '#ffc45277';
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
export function labels(ctx, points, edges, buttons, style, branch, selected, center) {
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
        const dx = Math.max(cap.width, p.badge ? measureBadge(ctx, p.badge) : 0) / 2,
          dy = (cap.rows * lineHeight + (p.badge ? 19 : 0)) / 2;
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
    if (title.firstChild?.nodeValue !== best.text) {
      title.textContent = best.text;
      if (p.badge) {
        const badge = document.createElement('small');
        badge.textContent = p.badge;
        title.append(badge);
      }
    }
    title.style.cssText =
      'left:' +
      (touch / 2 + best.cx - p.x) +
      'px;top:' +
      (touch / 2 + best.cy - p.y) +
      'px;font:' +
      font +
      ';color:' +
      (p.selected ? p.accent ?? gold : p.state === 'locked' ? '#dce4ef' : '#f4f7ff');
  }
}

function measureBadge(ctx, text) {
  ctx.font = "600 11px 'Segoe UI', sans-serif";
  return ctx.measureText(text).width + 14;
}
