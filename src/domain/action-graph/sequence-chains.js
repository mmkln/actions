// Use explicit sequence edges only. Independent heads keep their sibling order.
export function sequenceChains(nodes, ids) {
  const chains = [];
  const visited = new Set();
  for (const head of ids) {
    if (nodes.get(head).incoming.some((edge) => edge.type === 'sequence')) continue;
    const chain = [];
    let id = head;
    while (id) {
      if (visited.has(id)) throw new Error('Invalid sequence.');
      visited.add(id);
      chain.push(id);
      id = nodes.get(id).outgoing.find((edge) => edge.type === 'sequence')?.to;
    }
    chains.push(chain);
  }
  if (visited.size !== ids.length) throw new Error('Invalid sequence.');
  return chains;
}
