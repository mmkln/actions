import { el, icon } from '../graph-workspace/view.js';
import { messages } from '../graph-workspace/relations.js';

export const kinds = [
  ['decomposition', 'Містить', 'group'],
  ['sequence', 'Передує', 'arrow'],
  ['blocking', 'Блокує', 'locked'],
];

export function unavailable(model, source, target, kind, current) {
  const a = model.nodes.get(source);
  const b = model.nodes.get(target);
  const edges = (node) => node?.relations.filter((e) => e !== current) ?? [];
  if (edges(a).some((e) => e.to === target)) return messages.duplicate_relation;
  const parent = (node) => edges(node).find((e) => e.type === 'decomposition' && e.to === node.id)?.from;
  if (kind === 'decomposition' && parent(b)) return messages.multiple_parents;
  if (kind === 'sequence') {
    if (a && b && parent(a) !== parent(b)) return messages.different_parents;
    if (edges(a).some((e) => e.type === kind && e.from === source)) return messages.multiple_successors;
    if (edges(b).some((e) => e.type === kind && e.to === target)) return messages.multiple_predecessors;
  }
}

export function relationList(node, name, open, unlinkedCount, toggleCompletion) {
  const panel = el('section');
  function command(glyph, title, run) {
    const btn = el('button');
    btn.className = 'row';
    btn.append(glyph, el('span', title));
    btn.onclick = run;
    panel.append(btn);
    return btn;
  }
  if (node.state === 'ready' || node.state === 'done') {
    command(icon('done'), node.action.completed ? 'Відновити дію' : 'Завершити дію',
      () => toggleCompletion(node));
  }
  command(icon('group'), 'Додати складову', () => open({ source: node.id, kind: 'decomposition' }));
  command(el('b', '＋'), 'Додати зв’язок', () => open({ source: node.id }));
  for (const edge of node.relations) {
    const [, label, glyph] = kinds.find(([kind]) => kind === edge.type);
    command(icon(glyph), name(edge.from) + ' ' + label.toLowerCase() + ' ' + name(edge.to),
      () => open({ source: edge.from, target: edge.to, edge }));
  }
  if (unlinkedCount) {
    const catalog = command(el('b', String(unlinkedCount)), 'Незв’язані дії', () => open());
    catalog.id = 'dep-unlinked';
  }
  return panel;
}
