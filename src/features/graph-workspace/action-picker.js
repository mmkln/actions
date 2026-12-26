import { el, icon } from './view.js';
import { searchKey } from './search-key.js';

export function renderPicker(panel, { model, source, choose, initial = '', relations }) {
  const name = (id) => model.nodes.get(id).title;
  const input = el('input');
  input.type = 'search';
  input.maxLength = 500;
  input.placeholder = source ? relations.picker : 'Знайти незв’язану дію';
  input.setAttribute('aria-label', input.placeholder);
  input.autocomplete = 'off';
  input.value = initial;
  const list = el('div');
  list.className = 'dep-options';
  panel.append(input, list);
  let index;
  function highlight(i) {
    const buttons = list.querySelectorAll('button');
    if (!buttons.length) return;
    index = (i + buttons.length) % buttons.length;
    buttons.forEach((b, j) => b.classList.toggle('current', j === index));
    buttons[index].scrollIntoView({ block: 'nearest' });
  }
  function filter() {
    const query = input.value.trim(),
      key = searchKey(query);
    list.replaceChildren();
    const ids = source ? model.order : model.unlinked;
    let exact = false;
    for (const id of ids) {
      if (id === source || !model.nodes.get(id).canConnect || !searchKey(name(id)).includes(key)) continue;
      const title = el('span', name(id));
      const path = model.ancestors(id).map(name).join(' › ');
      if (path) title.append(el('small', path));
      const item = el('button');
      item.append(icon(model.nodes.get(id).state), title);
      item.onclick = () => choose({ target: id, initial: query });
      list.append(item);
      if (searchKey(name(id)) === key) exact = true;
    }
    if (relations.allowCreate && source && query && !exact) {
      const add = el('button', '＋ Створити «' + query + '»');
      add.className = 'create-linked';
      add.onclick = () => choose({ title: query, initial: query, requestId: crypto.randomUUID() });
      list.append(add);
    }
    if (!list.childElementCount)
      list.append(el('p', relations.empty || (source ? 'Введіть назву нової дії' : 'Дій не знайдено')));
    highlight(0);
  }
  input.oninput = filter;
  input.onkeydown = (e) => {
    if (e.isComposing || !['ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Enter') list.querySelector('.current')?.click();
    else highlight(index + (e.key === 'ArrowDown' ? 1 : -1));
  };
  filter();
  input.focus({ preventScroll: true });
}
