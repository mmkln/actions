const plural = new Intl.PluralRules('uk');
function gapLabel(count) {
  const form = { one: 'прогалина', few: 'прогалини', many: 'прогалин' };
  return count ? count + ' ' + form[plural.select(count)] : null;
}

// Membership alone determines orbits. Adding a dependency never moves a node.
export function projectRequirements({ achievements, requirements, dependencies, gaps }) {
  const nodes = new Map(), edges = [];
  const parents = new Map(achievements.map((item) => [item.id, item]));
  function add(item, role, parent = null) {
    const id = role === 'achievement' ? 'achievement:' + item.id : item.id;
    const node = {
      id, title: item.title, role, state: role, parent, root: parent ?? id,
      depth: parent ? 1 : 0, hub: role === 'achievement', canConnect: role === 'requirement',
      children: [], incoming: [], outgoing: [], gaps: [],
    };
    nodes.set(id, node);
    return node;
  }

  for (const item of requirements) {
    const achievement = parents.get(item.achievement);
    const parent = achievement && (nodes.get('achievement:' + achievement.id) ?? add(achievement, 'achievement'));
    const requirement = add(item, 'requirement', parent?.id);
    if (parent) {
      parent.children.push(requirement.id);
      edges.push({ from: parent.id, to: requirement.id, type: 'membership', editable: false });
    }
  }
  for (const gap of gaps) nodes.get(gap.requirement)?.gaps.push(gap);
  const roots = [];
  const byName = (a, b) => nodes.get(a).title.localeCompare(nodes.get(b).title, 'uk') || a.localeCompare(b);
  for (const node of nodes.values()) {
    if (!node.parent) roots.push(node.id);
    node.children.sort(byName);
    node.badge = gapLabel(node.gaps.length);
  }
  roots.sort(byName);
  const order = roots.concat(roots.flatMap((id) => nodes.get(id).children));
  for (const { id, source_id: from, target_id: to } of dependencies) {
    if (!nodes.get(from)?.canConnect || !nodes.get(to)?.canConnect) continue;
    const edge = { id, from, to, type: 'prerequisite' };
    nodes.get(from).outgoing.push(edge);
    nodes.get(to).incoming.push(edge);
    edges.push(edge);
  }

  function ancestors(id) {
    const { parent } = nodes.get(id);
    return parent ? [parent] : [];
  }
  const branchIds = (id) => new Set([id, ...nodes.get(id).children]);

  // Keep the traversals separate: A -> B <- C does not make C a prerequisite of A.
  function walk(id, direction, next, active = new Set()) {
    const seen = new Set([id]);
    for (const key of seen) {
      for (const edge of nodes.get(key)[direction]) {
        seen.add(edge[next]);
        active.add(edge);
      }
    }
    return seen;
  }

  function trace(id) {
    const active = new Set();
    const chain = nodes.get(id).hub ? branchIds(id) : walk(id, 'incoming', 'from', active);
    for (const key of walk(id, 'outgoing', 'to', active)) chain.add(key);
    const visible = new Set(chain);
    for (const key of chain) if (nodes.get(key).parent) visible.add(nodes.get(key).parent);
    return { active, chain, visible };
  }

  function inspect(id) {
    const node = nodes.get(id);
    const { active, chain, visible } = trace(id);
    return {
      node, chain, visible: chain.size > 1 ? visible : null,
      priority: (key) => chain.has(key) ? 2 : 0,
      activeEdge: (edge) => active.has(edge) || (node.hub && edge.from === id),
      preview(key) {
        const hovered = trace(key);
        return { visible: new Set([...visible, ...hovered.visible]), route: hovered.chain };
      },
    };
  }
  return {
    nodes, edges, roots, order, ancestors, branchIds, inspect,
    initial: dependencies.find((edge) => nodes.has(edge.target_id))?.target_id ??
      order.find((id) => nodes.get(id).canConnect),
    wouldCycle: (from, to) => walk(to, 'outgoing', 'to').has(from),
  };
}
