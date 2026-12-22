import { el } from './view.js';

export function searchKey(text) {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('uk')
    .trim()
    .replace(/['’‘ʼ`]/g, '')
    .replace(/\s+/g, ' ');
}

export function setupSearch(get, current, notFound) {
  const query = get('query'),
    matches = get('matches');
  function close() {
    matches.hidden = true;
    matches.replaceChildren();
    query.value = '';
  }
  function search() {
    const { model, rows } = current();
    if (!model) return;
    const { name, row } = rows;
    const needle = searchKey(query.value);
    matches.hidden = !needle;
    matches.replaceChildren();
    if (!needle) return;
    for (const id of model.order) {
      if (!searchKey(name(id)).includes(needle)) continue;
      const path = model.ancestors(id).map(name).join(' › ');
      matches.append(row(id, path || 'Верхній рівень'));
    }
    if (!matches.childElementCount) matches.append(el('p', notFound));
  }
  query.addEventListener('input', search);
  query.addEventListener('focus', search);
  query.addEventListener('click', search);
  get('finder').addEventListener('keydown', (event) => {
    const current = document.activeElement;
    if (event.key === 'Enter' && current === query && !matches.hidden)
      matches.querySelector('button')?.click();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (current === query) matches.querySelector('button')?.focus();
      else if (event.key === 'ArrowDown') current.nextElementSibling?.focus();
      else (current.previousElementSibling || query).focus();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      query.blur();
    }
  });
  get('finder').addEventListener('focusout', (event) => {
    if (!get('finder').contains(event.relatedTarget)) matches.hidden = true;
  });

  get('map').addEventListener('pointerdown', (event) => {
    if (!get('finder').contains(event.target)) matches.hidden = true;
    if (!get('legend').contains(event.target)) get('legend').open = false;
  });
  return {
    close,
    focus() {
      query.focus();
      query.select();
    },
  };
}
