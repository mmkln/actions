import { el, icon } from '../graph-workspace/view.js';

export const states = {
  ready: 'Доступно зараз',
  locked: 'Заблоковано',
  done: 'Завершено',
  group: 'Є незавершені складові',
  closed: 'Батьківська дія завершена',
};

export function renderDetails(details, model, info, { row, target, name }, editor) {
  const { node, path, gates, stops, steps, unlocks, external, required, groups, shared } = info;
  const id = node.id;
  function section(title, rows) {
    if (!rows.length) return;
    const group = el('section');
    group.append(el('h2', title), ...rows);
    details.append(group);
  }

  details.replaceChildren();
  const trail = el('nav');
  trail.id = 'dep-trail';
  trail.setAttribute('aria-label', 'Вкладеність дії');
  for (const key of path) {
    if (trail.childElementCount) trail.append(el('span', '›'));
    const link = target(key);
    link.textContent = name(key);
    trail.append(link);
  }
  const title = el('h1', name(id));
  title.tabIndex = -1;
  title.setAttribute('aria-live', 'polite');
  const status = el('div');
  status.className = 'status ' + node.state;
  let label = node.state === 'ready' && node.children.length ? 'Можна завершити' : states[node.state];
  if (node.state === 'group') label = 'Доступно зараз — ' + steps.length;
  if (
    node.state === 'locked' &&
    required.size &&
    gates.every((e) => !required.has(e.from) || e.type === 'sequence')
  )
    label = 'Очікує попередньої дії';
  if (node.state === 'locked' && required.size > 1)
    label += required.size === 2 ? ' · потрібні обидві умови' : ' · потрібні всі умови';
  status.append(icon(node.state), el('span', label));
  if (path.length) details.append(trail);
  details.append(title, status, editor);

  function nextSteps(key) {
    return (groups.get(key) || []).map((step) => {
      const btn = row(step);
      btn.classList.add('nested');
      return btn;
    });
  }
  const unmet = [],
    met = [];
  const shown = new Set();
  if (node.state !== 'done') {
    for (const key of stops) unmet.push(row(key, 'Батьківська дія завершена'));
  }
  for (const e of gates) {
    const completed = model.nodes.get(e.from).state === 'done';
    const seq = e.type === 'sequence';
    const relation = seq ? 'Попередня дія' : 'Блокування';
    const caption =
      relation +
      (e.to === id ? '' : ' для «' + name(e.to) + '»') +
      (model.ready.has(e.from) && node.state !== 'done' ? ' · доступно зараз' : '');
    const history = completed || node.state === 'done';
    (history ? met : unmet).push(row(e.from, caption, completed ? 'done' : seq ? 'arrow' : 'block'));
    if (!history && !shown.has(e.from)) {
      const rows = nextSteps(e.from);
      if (rows.length) unmet.push(el('small', 'Доступно зараз'), ...rows);
      shown.add(e.from);
    }
  }
  section('Що потрібно', unmet);
  section(
    'Спільні кроки',
    Array.from(shared, ([key, owners]) => row(key, 'Для ' + owners.map(name).join(' · '))),
  );
  if (node.children.length) {
    const count = node.children.filter((k) => model.nodes.get(k).state === 'done').length;
    const ordered = [...node.children].sort(
      (a, b) => Number(model.ready.has(b)) - Number(model.ready.has(a)),
    );
    section(
      'Складові · завершено ' + count + ' з ' + node.children.length,
      ordered.flatMap((key) => {
        const state = model.nodes.get(key).state;
        return [row(key, state === 'group' ? '' : states[state]), ...nextSteps(key)];
      }),
    );
    section(
      'Зовнішні передумови',
      info.outside.map((key) => {
        const targets = Array.from(external.get(key) || [], (target) => '«' + name(target) + '»').join(', ');
        return row(key, [nameOrRoot(key), 'Для ' + targets].filter(Boolean).join(' · '));
      }),
    );
  }
  section(
    'Відкриється після завершення',
    unlocks.map((key) =>
      row(key, model.nodes.get(key).children.length ? 'Можна буде завершити' : nameOrRoot(key), 'arrow'),
    ),
  );
  const others = node.outgoing
    .filter((e) => !unlocks.includes(e.to))
    .map((e) => {
      const seq = e.type === 'sequence';
      const hint = seq
        ? 'Далі в послідовності'
        : node.state === 'done'
          ? 'Блокування знято'
          : 'Залежить від цієї дії';
      return row(e.to, hint, seq ? 'arrow' : 'block');
    });
  section('Пов’язані дії', others);
  section(node.state === 'done' ? 'Передумови' : 'Виконані передумови', met);
  if (!node.children.length && !unmet.length && !others.length && !met.length && !unlocks.length) {
    details.append(el('p', 'Ця дія не має додаткових залежностей.'));
  }
  details.scrollTop = 0;
  function nameOrRoot(key) {
    const parent = model.nodes.get(key).parent;
    return parent ? name(parent) : '';
  }
}
