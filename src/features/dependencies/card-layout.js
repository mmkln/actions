// Coordinates belong to this projection only. Never read or persist board placements.
const GAP_X = 208;
const GAP_Y = 74;

export function visibleActions(model, focus) {
  const node = model.nodes.get(focus);
  if (!node) return new Set(model.order);
  // A leaf needs its siblings for sequence editing. Include direct external
  // dependencies, but don't recursively expand unrelated branches.
  const branch = model.branchIds(node.children.length ? focus : node.parent ?? focus);
  const visible = new Set(branch);
  for (const id of branch) {
    const { incoming, outgoing } = model.nodes.get(id);
    for (const edge of incoming) visible.add(edge.from);
    for (const edge of outgoing) visible.add(edge.to);
  }
  return visible;
}

export function boundsOf(cards) {
  let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
  for (const card of cards) {
    x = Math.min(x, card.x);
    y = Math.min(y, card.y);
    right = Math.max(right, card.x + card.width);
    bottom = Math.max(bottom, card.y + card.height);
  }
  return { x, y, width: right - x, height: bottom - y };
}

// Keep connected trees together. Pack independent components in rows so a
// collection of standalone actions doesn't turn into one very tall column.
export function layoutCards(model, sizes, aspect) {
  const entries = new Map();
  const roots = [];
  for (const id of model.order) {
    const size = sizes.get(id);
    if (!size) continue;
    const { parent, children } = model.nodes.get(id);
    const owner = entries.get(parent);
    const entry = {
      id, size, children: children.filter(key => sizes.has(key)),
      root: owner?.root ?? id, depth: owner ? owner.depth + 1 : 0,
    };
    entries.set(id, entry);
    if (!owner) roots.push(id);
  }
  const adjacent = new Map(roots.map(id => [id, new Set()]));
  for (const { from, to } of model.edges) {
    const a = entries.get(from)?.root, b = entries.get(to)?.root;
    if (a && b && a !== b) {
      adjacent.get(a).add(b);
      adjacent.get(b).add(a);
    }
  }
  for (const entry of [...entries.values()].reverse()) {
    const childrenHeight = entry.children.reduce((sum, id) => sum + entries.get(id).height + GAP_Y, -GAP_Y);
    entry.height = Math.max(entry.size.height, childrenHeight);
  }
  const groups = [];
  const seen = new Set();
  for (const id of roots) {
    if (seen.has(id)) continue;
    const group = new Set([id]);
    for (const key of group) {
      seen.add(key);
      for (const next of adjacent.get(key)) group.add(next);
    }
    groups.push(group);
  }
  const rank = new Map(roots.map((id, i) => [id, i]));
  const blocks = groups.map(group => {
    const queue = [...group].sort((a, b) => rank.get(a) - rank.get(b));
    let height = 0;
    for (const id of queue) {
      const entry = entries.get(id);
      entry.top = height;
      height += entry.height + GAP_Y * 1.6;
    }
    const widths = [];
    for (const id of queue) {
      const entry = entries.get(id);
      widths[entry.depth] = Math.max(widths[entry.depth] ?? 0, entry.size.width);
      let top = entry.top;
      for (const child of entry.children) {
        const part = entries.get(child);
        part.top = top;
        top += part.height + GAP_Y;
        queue.push(child);
      }
    }
    let width = 0;
    const columns = widths.map(w => {
      const start = width;
      width += w + GAP_X;
      return start;
    });
    return { queue, columns, width: width - GAP_X, height: height - GAP_Y * 1.6 };
  });
  const area = blocks.reduce((sum, b) => sum + (b.width + GAP_X) * (b.height + GAP_Y), 0);
  const limit = Math.sqrt(area * Math.max(.45, aspect));
  const result = new Map();
  let x = 0, y = 0, rowHeight = 0;
  for (const block of blocks) {
    if (x && x + block.width > limit) {
      y += rowHeight + GAP_Y * 1.6;
      rowHeight = x = 0;
    }
    for (const id of block.queue) {
      const { size, depth, top, height } = entries.get(id);
      result.set(id, {
        ...size, id, x: x + block.columns[depth], y: y + top + (height - size.height) / 2,
      });
    }
    rowHeight = Math.max(rowHeight, block.height);
    x += block.width + GAP_X;
  }
  return result;
}
