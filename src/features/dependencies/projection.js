import { calculateAvailability } from '../../domain/action-graph/availability.js';
import { sequenceChains } from '../../domain/action-graph/sequence-chains.js';

export function projectDependencies(graph) {
  const { states, ready } = calculateAvailability(graph);
  const done = (id) => states.get(id) === 'done';
  const blocks = graph.edges.filter((edge) => edge.type === 'blocking');
  const ordered = (ids) => sequenceChains(graph.nodes, ids).flat();
  const roots = ordered(graph.roots);
  const order = roots.slice();
  const nodes = new Map();
  for (const id of order) {
    const node = graph.nodes.get(id);
    const children = ordered(node.children);
    const state = states.get(id);
    nodes.set(id, {
      ...node, title: node.action.title, role: 'action', canConnect: true,
      children, state, closed: state === 'done' || state === 'closed',
    });
    order.push(...children);
  }
  function ancestors(id) {
    const result = [];
    for (let p = nodes.get(id).parent; p; p = nodes.get(p).parent) result.push(p);
    return result.reverse();
  }

  function branchIds(id) {
    const ids = new Set([id]);
    for (const key of ids) for (const child of nodes.get(key).children) ids.add(child);
    return ids;
  }

  function trace(id) {
    const node = nodes.get(id);
    const path = ancestors(id);
    const gates = [...path, id].flatMap((key) => nodes.get(key).incoming);
    const stops = path.filter(done);
    const causes = new Set();
    const steps = new Set();
    const visited = new Map(),
      external = new Map();
    const local = (key) => key === id || ancestors(key).includes(id);
    // Trace backwards to actionable prerequisites, even across branches.
    // Containment is traversed downward for unfinished parts only.
    // Remember the first crossing into a different branch. The same
    // prerequisite can support several components of this direction.
    const stack = [[id, null]];
    // Remember every way back to the selection, including shared steps.
    const toward = new Map();
    function follow(from, to, via, owner = to) {
      if (!toward.has(from)) toward.set(from, new Set());
      toward.get(from).add(to).add(owner);
      stack.push([from, via]);
    }
    function route(from) {
      const ids = new Set([from]);
      for (const key of ids) for (const next of toward.get(key) || []) ids.add(next);
      return ids;
    }
    while (stack.length) {
      const [key, via] = stack.pop();
      if (!visited.has(key)) visited.set(key, new Set());
      if (visited.get(key).has(via)) continue;
      visited.get(key).add(via);
      const current = nodes.get(key);
      if (ready.has(key) && key !== id) {
        steps.add(key);
        if (via && !local(key)) {
          if (!external.has(key)) external.set(key, new Set());
          external.get(key).add(via);
        }
      }
      if (done(key)) continue;
      for (const owner of [...ancestors(key), key]) {
        // A parent's gate is already on its own route. Traversing it
        // again for each child would light up unrelated siblings.
        if (owner !== key && visited.get(owner)?.has(via)) continue;
        for (const edge of nodes.get(owner).incoming) {
          causes.add(edge);
          if (!done(edge.from)) {
            const crossing = node.children.length && !via && !local(edge.from);
            follow(edge.from, key, crossing ? edge.to : via, owner);
          }
        }
      }
      if (!current.closed) {
        for (const child of current.children) if (!done(child)) follow(child, key, via);
      }
    }
    const related = new Set([...path, ...visited.keys()]);
    for (const edge of causes) related.add(edge.from).add(edge.to);
    return { node, path, gates, stops, causes, steps: [...steps], external, related, route };
  }

  function inspect(id) {
    // A completed prerequisite may still leave another gate in place.
    // Diff a private projection instead of assuming every successor opens.
    let unlocks = [];
    if (ready.has(id)) {
      const after = calculateAvailability(graph, id);
      unlocks = [...after.ready].filter((key) => !ready.has(key));
    }
    const info = trace(id);
    const { node, gates, steps, route } = info;
    const required = new Set(gates.filter((e) => !done(e.from)).map((e) => e.from));
    // Keep the main prerequisite chains visible across branches.
    // A component only joins the highlighted path when previewed.
    const chain = new Set([id]);
    if (!node.closed)
      for (const key of chain) {
        for (const owner of [...ancestors(key), key]) {
          for (const edge of nodes.get(owner).incoming) {
            if (!done(edge.from)) chain.add(owner).add(edge.from);
          }
        }
      }
    const groups = new Map(),
      shared = new Map(),
      outside = [];
    if (!node.closed)
      for (const key of steps) {
        if (required.has(key) || node.children.includes(key)) continue;
        let owner;
        if (required.size) {
          const path = route(key);
          const owners = [...required].filter((gate) => path.has(gate));
          if (owners.length > 1) {
            shared.set(key, owners);
            continue;
          }
          owner = owners[0];
        }
        owner ??= ancestors(key).find((k) => node.children.includes(k));
        if (owner === undefined) {
          outside.push(key);
          continue;
        }
        if (!groups.has(owner)) groups.set(owner, []);
        groups.get(owner).push(key);
      }
    const suggested = new Set([...steps, ...unlocks]);
    return {
      ...info, unlocks, required, groups, shared, outside, chain,
      visible: node.state === 'locked' ? info.related : null,
      priority: (key) => required.has(key) ? 3 : chain.has(key) ? 2 : suggested.has(key) ? 1 : 0,
      activeEdge: (edge) =>
        edge.from === id || edge.to === id || info.causes.has(edge) ||
        (edge.type === 'decomposition' && info.path.includes(edge.to)),
      preview(key) {
        const hovered = key === id ? info : trace(key);
        const path = route(key);
        const visible = new Set([...chain, ...info.path, ...path, ...hovered.related, ...branchIds(key)]);
        for (const edge of hovered.node.outgoing) visible.add(edge.to);
        return { visible, route: path };
      },
    };
  }
  const first =
    blocks.find((e) => !done(e.from) && !done(e.to)) ||
    graph.edges.find((e) => e.type === 'sequence' && !done(e.from) && !done(e.to));
  return {
    nodes,
    order,
    roots,
    ready,
    blocks,
    inspect,
    trace,
    branchIds,
    ancestors,
    edges: graph.edges,
    unlinked: order.filter((id) => !nodes.get(id).relations.length),
    initial: first?.to ?? roots[0],
  };
}
