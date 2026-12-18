// Only Action IDs belong to this graph. Keep placement and presentation out of it.
export function createActionGraph({ actions, relations }) {
  const nodes = new Map(
    actions.map((action) => [
      action.id,
      {
        id: action.id,
        action,
        parent: null,
        children: [],
        incoming: [],
        outgoing: [],
        relations: [],
      },
    ]),
  );
  const edges = relations.map(({ id, source_id, target_id, kind, position }) => ({
    id,
    from: source_id,
    to: target_id,
    type: kind,
    position,
  }));
  for (const edge of edges) {
    const source = nodes.get(edge.from);
    const target = nodes.get(edge.to);
    if (!source || !target || !['decomposition', 'sequence', 'blocking'].includes(edge.type)) {
      throw new Error('Invalid action relation.');
    }
    source.relations.push(edge);
    target.relations.push(edge);
    if (edge.type === 'decomposition') {
      if (target.parent) throw new Error('Duplicate parent.');
      target.parent = source.id;
      source.children.push(edge);
    } else {
      source.outgoing.push(edge);
      target.incoming.push(edge);
    }
  }

  const roots = [];
  for (const node of nodes.values()) {
    if (!node.parent) roots.push(node.id);
    node.children = node.children.sort((a, b) => a.position - b.position).map((edge) => edge.to);
  }
  // Parents always precede their children, even when the API returns children first.
  const order = roots.slice();
  for (const id of order) {
    const node = nodes.get(id);
    const parent = nodes.get(node.parent);
    node.root = parent?.root ?? id;
    node.depth = (parent?.depth ?? -1) + 1;
    order.push(...node.children);
  }
  if (order.length !== nodes.size) throw new Error('Invalid action hierarchy.');
  return { nodes, edges, roots, order };
}
