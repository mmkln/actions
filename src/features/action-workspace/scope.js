export function visibleActions(model, focus) {
  const node = model.nodes.get(focus);
  if (!node) return null;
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
