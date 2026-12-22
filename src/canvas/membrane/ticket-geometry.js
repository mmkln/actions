// World units. The stub stays fixed when the user resizes the text column.
export const TICKET = Object.freeze({
  stub: 76, notch: 16, corner: 22, gap: 16, right: 20, vertical: 18,
});
const inset = TICKET.stub + TICKET.gap + TICKET.right;

export function ticketAutoSize(width, height) {
  return {
    width: Math.max(304, width + inset),
    height: Math.max(152, height + 2 * TICKET.vertical),
  };
}

export function ticketContentBounds(width, height) {
  return { width: width - inset, height: height - 2 * TICKET.vertical };
}

export function ticketGeometry(width, height) {
  const { stub: s, notch: n, corner: r } = TICKET;
  const pathData = [
    `M${r} 0 H${s - n} a${n} ${n} 0 0 0 ${2 * n} 0`,
    `H${width - r} a${r} ${r} 0 0 1 ${r} ${r}`,
    `V${height - r} a${r} ${r} 0 0 1 ${-r} ${r}`,
    `H${s + n} a${n} ${n} 0 0 0 ${-2 * n} 0`,
    `H${r} a${r} ${r} 0 0 1 ${-r} ${-r}`,
    `V${r} a${r} ${r} 0 0 1 ${r} ${-r} Z`,
  ].join(' ');
  return { radius: r, pathData, ticket: { notchX: s - width / 2, notchRadius: n } };
}

// Intersect a unit ray with the outermost visible edge, looking in from
// outside. A ray can cross a concave notch twice before reaching the edge.
export function ticketAnchorDistance({ rx, ry, radius, ticket }, u, v) {
  const { notchX, notchRadius } = ticket;
  const x = Math.abs(u), y = Math.abs(v);
  const t = Math.min(rx / x, ry / y);
  if (Math.hypot(u * t - notchX, y * t - ry) < notchRadius) {
    const projection = u * notchX + y * ry;
    const perpendicular = u * ry - y * notchX;
    return projection - Math.sqrt(Math.max(0, notchRadius ** 2 - perpendicular ** 2));
  }
  const cx = rx - radius, cy = ry - radius;
  if (x * t <= cx || y * t <= cy) return t;
  const perpendicular = x * cy - y * cx;
  return x * cx + y * cy + Math.sqrt(Math.max(0, radius ** 2 - perpendicular ** 2));
}
