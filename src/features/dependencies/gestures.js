// Place the handle after labels are laid out. Hovering must never reflow the map.
export function handlePosition(owner, points, radius, edges = []) {
  const offset = owner.hit / 2 + radius - 5;
  let best, least = Infinity;
  for (const step of [0, -1, 1, 4, -3, 3, 2, -2]) {
    const angle = (step * Math.PI) / 4;
    const x = owner.x + Math.cos(angle) * offset;
    const y = owner.y + Math.sin(angle) * offset;
    let cost = 0;
    // Keep the prerequisite arrowhead visible, even under the selected node's handle.
    for (const { a, b, type, line } of edges) {
      if (type !== 'prerequisite') continue;
      if (b === owner.id && Math.hypot(line.ex - x, line.ey - y) < radius + 8) cost += 5;
      if (a === owner.id && Math.hypot(line.x - x, line.y - y) < radius + 3) cost += 2;
    }
    for (const p of points.values()) {
      if (p !== owner && Math.hypot(p.x - x, p.y - y) < p.hit / 2 + radius) cost += 10;
      const c = p.caption;
      if (c && Math.abs(c.cx - x) < c.dx + radius && Math.abs(c.cy - y) < c.dy + radius) cost++;
    }
    if (!cost) return { x, y };
    if (cost < least) {
      best = { x, y };
      least = cost;
    }
  }
  return best;
}

// The link handle owns its pointer, including after it leaves the circle.
// Pan and pinch never receive half of a connection gesture.
export function bindHandle(port, { locate, hit, preview, open, busy }) {
  let drag;
  function cancel() {
    if (!drag) return false;
    const { pointerId } = drag;
    drag = null;
    if (port.hasPointerCapture(pointerId)) port.releasePointerCapture(pointerId);
    preview(null);
    return true;
  }
  port.onpointerdown = (event) => {
    event.stopPropagation();
    if (event.button !== 0 || drag || busy()) return;
    port.setPointerCapture(event.pointerId);
    drag = { source: port.dataset.source, pointerId: event.pointerId, start: locate(event) };
  };
  port.onpointermove = (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const point = locate(event);
    if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 4) return;
    drag.moved = true;
    const target = hit(event);
    preview({ source: drag.source, target: target === drag.source ? null : target, point });
  };
  port.onpointerup = (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    const { source, moved } = drag;
    const target = moved ? hit(event) : null;
    const point = moved ? locate(event) : undefined;
    cancel();
    if (
      source !== target &&
      (!moved || port.parentElement.contains(document.elementFromPoint(event.clientX, event.clientY)))
    )
      open({ source, target, point });
  };
  port.onclick = (event) => {
    event.stopPropagation();
    if (!event.detail && !busy()) open({ source: port.dataset.source });
  };
  port.onpointercancel = port.onlostpointercapture = cancel;
  window.addEventListener('blur', cancel);
  return {
    active: () => !!drag,
    cancel,
    destroy() {
      window.removeEventListener('blur', cancel);
    },
  };
}

export function edgeAt(edges, { x, y }) {
  // Distance to short segments of the very same quadratic that was painted.
  let best,
    distance = 9;
  for (const { edge, line } of edges) {
    if (edge.editable === false) continue;
    const { c, ex, ey } = line;
    let x0 = line.x,
      y0 = line.y;
    for (let i = 1; i <= 24; i++) {
      const t = i / 24,
        k = 1 - t;
      const x1 = k * k * line.x + 2 * k * t * c.x + t * t * ex;
      const y1 = k * k * line.y + 2 * k * t * c.y + t * t * ey;
      const dx = x1 - x0,
        dy = y1 - y0;
      const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(x - x0 - u * dx, y - y0 - u * dy);
      if (d < distance) {
        best = edge;
        distance = d;
      }
      x0 = x1;
      y0 = y1;
    }
  }
  return best;
}
