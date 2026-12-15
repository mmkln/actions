// The same contour drives the DOM clip, 2D fallback, link anchors and WebGL.
// Polygon vertices are the centres of the corner arcs, relative to the centre.
function roundedPolygon(vertices, radius, rx, ry) {
  const edges = vertices.map(([x, y], i) => {
    const [u, v] = vertices[(i + 1) % vertices.length];
    const factor = radius / Math.hypot(u - x, v - y);
    const dx = (v - y) * factor;
    const dy = (x - u) * factor;
    return [
      [x + dx + rx, y + dy + ry],
      [u + dx + rx, v + dy + ry],
    ];
  });
  const commands = edges.map(([start, end], i) =>
    (i ? `A${radius} ${radius} 0 0 1 ` : 'M') + start.join(' ') + 'L' + end.join(' '));
  return commands.join(' ') + ` A${radius} ${radius} 0 0 1 ${edges[0][0].join(' ')} Z`;
}

export function measureNode(appearance, width, height) {
  const { shape } = appearance;
  const w = width / 2;
  const h = height / 2;
  let rx = w, ry = h + 6, radius = 0, pathData = null;
  const vertices = [];
  if (shape === 'ellipse') {
    rx = Math.ceil(Math.max(138, w * 1.18 + 11));
    ry = Math.ceil(Math.max(77, h * 1.41 + 12));
    pathData = `M0 ${ry}a${rx} ${ry} 0 1 1 ${rx * 2} 0a${rx} ${ry} 0 1 1 ${-rx * 2} 0Z`;
  } else if (shape === 'capsule') {
    ry = Math.ceil(Math.max(79, h + 29));
    rx = Math.ceil(Math.max(152, w + ry * .62, ry + 30));
    // Keep four distinct arc centres for the shader and wire hit tests.
    radius = ry * .88;
    const x = rx - radius, y = ry - radius;
    vertices.push([-x, -y], [x, -y], [x, y], [-x, y]);
    pathData = roundedPolygon(vertices, radius, rx, ry);
  } else if (shape !== 'text') {
    const arrow = shape === 'arrow';
    rx = Math.ceil(Math.max(152, w + (arrow ? 57 : 36)));
    ry = Math.ceil(Math.max(79, h + 29));
    radius = Math.min(47, ry * 0.49);
    const x = rx - radius, y = ry - radius;
    const left = -x + (arrow ? 0 : 30);
    vertices.push([left, -y], [x - 44, -y], [x, 0], [x - 44, y], [left, y]);
    if (!arrow) vertices.push([-x, 0]);
    pathData = roundedPolygon(vertices, radius, rx, ry);
  }
  return {
    width: rx * 2, height: ry * 2, appearance, rx, ry, radius, pathData,
    vertices: new Float32Array(vertices.flat()),
  };
}

function insideRoundedPolygon(node, x, y) {
  const { vertices: v, radius } = node;
  let inside = true;
  for (let i = 0; i < v.length; i += 2) {
    const j = (i + 2) % v.length;
    const dx = v[j] - v[i], dy = v[j + 1] - v[i + 1];
    const px = x - v[i], py = y - v[i + 1];
    if (px * dy > py * dx) inside = false;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(px - t * dx, py - t * dy) <= radius) return true;
  }
  return inside;
}

export function getNodeAnchor(node, dx, dy) {
  const { x, y, width, height, appearance } = node;
  const length = Math.hypot(dx, dy);
  const cx = x + width / 2, cy = y + height / 2;
  if (!length) return { x: cx, y: cy };
  const u = dx / length, v = dy / length;
  let distance;
  if (appearance?.shape === 'ellipse') {
    distance = 1 / Math.hypot(u / node.rx, v / node.ry);
  } else if (node.vertices?.length) {
    let lo = 0, hi = Math.hypot(node.rx, node.ry);
    for (let i = 0; i < 13; i++) {
      const t = (lo + hi) / 2;
      if (insideRoundedPolygon(node, t * u, t * v)) lo = t;
      else hi = t;
    }
    distance = hi;
  } else {
    distance = Math.min(width / (2 * Math.abs(u)), height / (2 * Math.abs(v)));
  }
  const gap = appearance?.material ? 7 : 3;
  return { x: cx + (distance + gap) * u, y: cy + (distance + gap) * v };
}
