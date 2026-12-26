import { el, icon } from '../graph-workspace/view.js';

export function renderRequirementDetails(panel, model, { node }, { row, target, name }, open) {
  function section(label, items, empty) {
    const group = el('section');
    group.append(el('h2', label));
    if (items.length) group.append(...items);
    else group.append(el('p', empty));
    panel.append(group);
  }

  function dependency(edge, otherId) {
    const item = el('div');
    item.className = 'requirement-edge';
    const edit = el('button', '⋯');
    edit.setAttribute('aria-label', 'Зв’язок із «' + name(otherId) + '»');
    edit.onclick = () => open({ source: edge.from, target: edge.to, edge });
    item.append(row(otherId), edit);
    return item;
  }

  panel.replaceChildren();
  if (node.parent) {
    const trail = el('nav');
    trail.id = 'dep-trail';
    const link = target(node.parent);
    link.textContent = name(node.parent);
    trail.append(link);
    panel.append(trail);
  }
  const title = el('h1', node.title);
  title.tabIndex = -1;
  title.setAttribute('aria-live', 'polite');
  const status = el('div');
  status.className = 'status';
  status.append(icon(node.role), el('span', node.hub ? 'Досягнення' : 'Вимога'));
  panel.append(title, status);
  if (node.hub) {
    section('Вимоги', node.children.map((id) => row(id, model.nodes.get(id).badge)));
    return;
  }
  const add = el('button');
  add.className = 'row';
  add.append(el('span', '＋'), el('span', 'Додати залежність'));
  add.onclick = () => open({ source: node.id });
  panel.append(add);
  section('Що потрібно', node.incoming.map((edge) => dependency(edge, edge.from)), 'Немає передумов');
  section('Що залежить', node.outgoing.map((edge) => dependency(edge, edge.to)), 'Немає залежних вимог');
  section('Прогалини', node.gaps.map((gap) => el('p', gap.title)), 'Прогалин не додано');
}
