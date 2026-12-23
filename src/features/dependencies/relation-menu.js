import { el, icon } from './view.js';
import { renderPicker } from './action-picker.js';
import { kinds, relationError } from './relations.js';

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

export function createRelationMenu({ get, map, current, change, select, busy, relations }) {
  const panel = get('overlay');
  const surface = get('surface');
  let session;
  const name = (id) => current().nodes.get(id)?.title;
  function close(returnFocus = false) {
    if (!session) return false;
    const source = session.source;
    session = null;
    panel.hidden = true;
    panel.replaceChildren();
    map.setDraft(null);
    if (returnFocus) get(source ? 'nodes' : 'unlinked')?.focus({ preventScroll: true });
    return true;
  }
  function position() {
    if (!session) return;
    const { source, target, point, edge } = session;
    const a = map.anchor(source),
      b = map.anchor(target);
    const w = surface.clientWidth,
      h = surface.clientHeight;
    const width = panel.offsetWidth,
      height = panel.offsetHeight;
    const clamp = (n, max) => Math.max(10, Math.min(n, max - 10));
    let x = w - width - 16,
      y = 66;
    if (source) {
      if (a?.right != null && b) {
        const arc = Math.abs(b.y - a.y) * .34;
        const right = Math.max(a.right, b.right) + Math.max(50, arc + 32);
        const left = Math.min(a.left, b.left) - width - 28;
        x = right + width <= w - 10 ? right : left >= 10 ? left : w - width - 12;
        y = (a.y + b.y - height) / 2;
      } else if (a && b && (!edge || !point)) {
        x = (a.x + b.x - width) / 2;
        y = (a.y + b.y) / 2 + 34;
      } else {
        const pos = point ?? a ?? { x: w / 2, y: h / 2 };
        const gap = point ? 14 : (pos.r ?? 0) + 32;
        x = pos.x + gap + width < w ? pos.x + gap : pos.x - gap - width;
        y = pos.y - 30;
        if (edge) {
          x = pos.x - width / 2;
          y = pos.y + 18;
        }
      }
    }
    x = clamp(x, w - width);
    y = clamp(y, h - height);
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
    if (source)
      map.setDraft({ ...session, point: { x: a && a.x > x + width / 2 ? x + width : x, y: y + 30 } });
  }

  function menu() {
    panel.replaceChildren();
    const { source, target, title, requestId, reverse, edge, initial } = session;
    const from = reverse ? target : source,
      to = reverse ? source : target;
    const pair = el('div');
    pair.className = 'dep-pair';
    for (const id of [from, to]) {
      const text = el('span', name(id) || title);
      text.title = text.textContent;
      if (pair.childElementCount) pair.append(el('b', '→'));
      pair.append(text);
    }
    panel.append(pair);
    const error = el('p');
    error.setAttribute('role', 'alert');
    error.hidden = true;
    const hint = el('small');
    hint.className = 'dep-hint';
    const options = [];
    function option(label, action) {
      const btn = el('button', label);
      btn.onclick = action;
      options.push(btn);
      panel.append(btn);
      return btn;
    }
    async function commit(command) {
      if (busy()) return;
      panel.setAttribute('aria-busy', 'true');
      for (const b of options) b.disabled = true;
      try {
        await change(command);
      } catch (e) {
        if (!panel.contains(error)) return;
        error.textContent = relationError(e);
        error.hidden = false;
        for (const b of options) b.disabled = false;
        position();
      } finally {
        panel.removeAttribute('aria-busy');
      }
    }
    if (relations.explanation) panel.append(el('p', relations.explanation));
    for (const [kind, label, glyph] of relations.kinds) {
      if (edge && !relations.allowEdit) continue;
      const unchanged = edge?.type === kind && !reverse;
      const reason = relations.unavailable(current(), from, to, kind, edge);
      const btn = option(label, () => {
        if (unchanged) return close(true);
        if (reason) return;
        const values = title
          ? { existingActionId: source, title, requestId, direction: reverse ? 'incoming' : 'outgoing', kind }
          : { sourceId: from, targetId: to, kind };
        commit({ operation: edge ? 'edit' : title ? 'linked' : 'add', edge, values });
      });
      btn.dataset.kind = kind;
      btn.prepend(icon(glyph));
      if (unchanged) btn.append(el('b', '✓'));
      if (reason) {
        btn.title = reason;
        btn.setAttribute('aria-disabled', 'true');
        if (relations.kinds.length === 1) hint.textContent = reason;
      }
      btn.onfocus = btn.onpointerenter = () => {
        session.kind = kind;
        hint.textContent =
          reason ||
          (kind === 'sequence' && title && current().nodes.get(source).parent
            ? 'Новий крок увійде до тієї ж батьківської дії.'
            : '');
        position();
      };
    }
    if (!edge || relations.allowEdit) option('Змінити напрямок', () => {
      session.reverse = !reverse;
      menu();
    }).className = 'reverse';
    if (edge) {
      if (!relations.allowEdit) option('Закрити', () => close(true));
      option('Від’єднати', () => commit({ operation: 'remove', edge })).className = 'detach';
    } else {
      const choose = option(relations.chooseOther, () => open({ source, initial, point: session.point }));
      if (relations.allowEdit) choose.prepend(icon('link'));
    }
    panel.append(hint, error);
    position();
    const preferred =
      options.find((b) => b.dataset.kind === session.kind && !b.hasAttribute('aria-disabled')) ??
      options.find((b) => !b.hasAttribute('aria-disabled'));
    preferred.focus({ preventScroll: true });
  }
  function open(draft = {}) {
    if (busy()) return;
    const legend = get('legend');
    if (legend) legend.open = false;
    session = { ...draft, kind: draft.edge?.type ?? draft.kind ?? relations.defaultKind };
    panel.hidden = false;
    panel.replaceChildren();
    if (draft.target || draft.title) return menu();
    renderPicker(panel, {
      model: current(),
      relations,
      ...draft,
      choose: (choice) => {
        if (!draft.source) {
          close();
          select(choice.target, 'reveal');
        } else open({ ...draft, ...choice });
      },
    });
    position();
  }
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!busy()) close(true);
      return;
    }
    if (e.defaultPrevented || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const items = [...panel.querySelectorAll('button')];
    const index = items.indexOf(e.target);
    if (index < 0) return;
    e.preventDefault();
    items[(index + items.length + (e.key === 'ArrowDown' ? 1 : -1)) % items.length].focus();
  };
  get('map').addEventListener(
    'pointerdown',
    (e) => {
      if (!panel.contains(e.target) && !busy()) close();
    },
    true,
  );
  const observer = new ResizeObserver(position);
  observer.observe(panel);
  observer.observe(surface);
  return { open, close, destroy: () => observer.disconnect() };
}
