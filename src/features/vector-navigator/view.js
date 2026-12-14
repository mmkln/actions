import { icon } from '../../ui/icons.js';
import { LABEL_RADIUS, MENU_SIZE, sectorOutline, sectorPolygon } from './model.js';

export function createVectorNavigatorView(mountPoint, handlers) {
  const document = mountPoint.ownerDocument;
  const window = document.defaultView;
  const abort = new window.AbortController();
  const options = { signal: abort.signal };
  const host = document.createElement('div');
  host.className = 'vector-navigator';
  host.innerHTML = `
    <button class="vector-navigator__launcher" type="button" aria-haspopup="dialog" aria-expanded="false" hidden>
      ${icon('vector')}<span>Vectors</span><kbd>V</kbd>
    </button>
    <nav class="vector-shortcuts" aria-label="Pinned vectors" hidden></nav>
    <dialog class="vector-navigator__dialog" aria-label="Vector navigator" tabindex="-1">
      <section class="vector-navigator__panel">
        <div class="vector-navigator__ring" aria-label="Vector shortcuts"></div>
        <div class="vector-navigator__center">
          <div class="vector-navigator__heading">
            <div><small data-caption>Your canvas</small><h2>Vectors</h2></div>
            <button type="button" class="vector-navigator__close" aria-label="Close vector navigator">${icon('close')}</button>
          </div>
          <label class="vector-navigator__search">
            ${icon('search')}
            <input type="search" placeholder="Find a vector…" aria-label="Find a vector" autocomplete="off" />
            <button type="button" class="vector-navigator__search-clear" aria-label="Clear vector search" hidden>${icon('close')}</button>
          </label>
          <button type="button" class="vector-navigator__back" aria-label="Back to previous canvas view" title="Back to previous view">${icon('arrow-left')}<span>Previous view</span></button>
        </div>
        <div class="vector-navigator__list" data-native-scroll hidden>
          <div class="vector-navigator__list-heading"><span data-list-label>All vectors</span><button type="button" data-cancel-assignment hidden>Cancel</button></div>
          <div class="vector-navigator__results"></div>
        </div>
        <p class="vector-navigator__status" role="status" aria-live="polite"></p>
      </section>
      <p class="vector-navigator__hint"><span></span><small>Esc to close</small></p>
    </dialog>`;
  mountPoint.append(host);
  const find = (selector) => host.querySelector(selector);
  const launcher = find('.vector-navigator__launcher');
  const shortcuts = find('.vector-shortcuts');
  let shortcutSignature = '';
  const dialog = find('dialog');
  const panel = find('.vector-navigator__panel');
  const ring = find('.vector-navigator__ring');
  const input = find('input');
  const clear = find('.vector-navigator__search-clear');
  const back = find('.vector-navigator__back');
  const list = find('.vector-navigator__list');
  const results = find('.vector-navigator__results');
  const listLabel = find('[data-list-label]');
  const cancelAssignment = find('[data-cancel-assignment]');
  const heading = find('h2');
  const caption = find('[data-caption]');
  const hint = find('.vector-navigator__hint');
  let resultsSignature = '';
  const outlines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  outlines.setAttribute('viewBox', `0 0 ${MENU_SIZE} ${MENU_SIZE}`);
  outlines.setAttribute('aria-hidden', 'true');
  outlines.classList.add('vector-navigator__outlines');

  const sectors = Array.from({ length: 6 }, (_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'vector-navigator__sector';
    button.dataset.slot = index;
    button.style.clipPath = sectorPolygon(index);
    const label = document.createElement('span');
    const angle = (index * 60 - 90) * Math.PI / 180;
    label.style.left = `${MENU_SIZE / 2 + Math.cos(angle) * LABEL_RADIUS}px`;
    label.style.top = `${MENU_SIZE / 2 + Math.sin(angle) * LABEL_RADIUS}px`;
    button.append(label);
    button.addEventListener('click', () => handlers.onSlot(index), options);
    ring.append(button);
    const outline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    outline.setAttribute('d', sectorOutline(index));
    outlines.append(outline);
    return { button, label, outline };
  });
  ring.append(outlines);

  launcher.addEventListener('click', handlers.onOpen, options);
  find('.vector-navigator__close').addEventListener('click', handlers.onClose, options);
  input.addEventListener('focus', handlers.onSearch, options);
  input.addEventListener('input', () => handlers.onQuery(input.value), options);
  clear.addEventListener('click', () => { handlers.onQuery(''); input.focus({ preventScroll: true }); }, options);
  back.addEventListener('click', handlers.onBack, options);
  cancelAssignment.addEventListener('click', handlers.onCancelAssignment, options);
  results.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.pin !== undefined) handlers.onPin(button.dataset.pin);
    else if (button.dataset.replace !== undefined) handlers.onReplace(Number(button.dataset.replace));
    else if (button.dataset.vectorId) handlers.onSelect(button.dataset.vectorId);
  }, options);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); handlers.onClose(); }, options);
  dialog.addEventListener('pointerdown', (event) => {
    if (event.target !== dialog) return;
    event.preventDefault();
    event.stopPropagation();
    handlers.onClose();
  }, options);

  function makeButton(text, className) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    return button;
  }

  function renderShortcuts(model) {
    const pinned = model.slots.map(id => model.vectors.find(v => v.id === id)).filter(Boolean);
    shortcuts.hidden = !model.active || !pinned.length;
    if (shortcuts.hidden) return;
    const signature = JSON.stringify(pinned.map(({ id, title }) => [id, title]));
    if (signature !== shortcutSignature) {
      shortcutSignature = signature;
      shortcuts.replaceChildren(...[{ id: null, title: 'Show entire canvas' }, ...pinned].map(({ id, title }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.title = title;
        if (id === null) {
          button.innerHTML = icon('overview');
          button.setAttribute('aria-label', title);
        } else button.textContent = title;
        button.addEventListener('click', () => handlers.onShortcut(id));
        return button;
      }));
    }
    Array.from(shortcuts.children).forEach((button, i) => {
      button.disabled = model.disabled;
      button.setAttribute('aria-current', String((pinned[i - 1]?.id ?? null) === model.lastVisited));
    });
  }

  function render(model) {
    renderShortcuts(model);
    launcher.hidden = !model.active;
    launcher.disabled = model.disabled;
    launcher.setAttribute('aria-expanded', String(model.mode !== 'closed'));
    const showList = model.searching || model.compact;
    panel.dataset.list = String(showList);
    ring.hidden = showList;
    list.hidden = !showList;
    if (model.center) {
      panel.style.left = `${model.center.x}px`;
      panel.style.top = `${model.center.y}px`;
      hint.style.left = `${model.center.x}px`;
      hint.style.top = `${model.center.y + (model.compact ? Math.min(250, (window.innerHeight - 80) / 2) : MENU_SIZE / 2) + 10}px`;
    }
    if (input.value !== model.query) input.value = model.query;
    clear.hidden = !model.query;
    caption.textContent = showList ? 'Jump to a direction' : model.lastVisitedTitle ? 'Last visited' : 'Your canvas';
    heading.textContent = showList ? 'Vectors' : model.lastVisitedTitle ?? 'Vectors';
    heading.title = heading.textContent;
    back.disabled = !model.canGoBack;
    hint.querySelector('span').textContent = model.mode === 'hold'
      ? 'Move to a vector · release V to go' : 'Choose a shortcut or search all vectors';
    sectors.forEach(({ button, label, outline }, index) => {
      const vector = model.vectors.find(({ id }) => id === model.slots[index]);
      label.textContent = vector?.title ?? '+ Pin vector';
      button.title = vector?.title ?? `Choose vector for shortcut ${index + 1}`;
      button.setAttribute('aria-label', button.title);
      button.classList.toggle('is-empty', !vector);
      button.classList.toggle('is-selected', Boolean(vector && vector.id === model.selectedId));
      outline.classList.toggle('is-selected', Boolean(vector && vector.id === model.selectedId));
    });
    cancelAssignment.hidden = model.assignSlot === null && !model.replaceId;
    listLabel.textContent = model.replaceId ? 'Choose a shortcut to replace'
      : model.assignSlot !== null ? `Choose vector for shortcut ${model.assignSlot + 1}`
      : `${model.results.length} ${model.results.length === 1 ? 'vector' : 'vectors'} · pin up to six`;
    find('.vector-navigator__status').textContent = model.error || (model.results.length ? '' : model.query ? 'No matching vectors.' : 'No vectors on this canvas yet.');

    // Hover selection must not replace focused controls or reset list scroll.
    const signature = JSON.stringify([model.results, model.slots, model.replaceId, model.assignSlot]);
    if (signature !== resultsSignature) {
      resultsSignature = signature;
      const fragment = document.createDocumentFragment();
      if (model.replaceId) {
        model.slots.forEach((id, index) => {
          const title = model.vectors.find((vector) => vector.id === id)?.title ?? 'Empty shortcut';
          const button = makeButton(`${index + 1}. ${title}`, 'vector-navigator__result');
          button.dataset.replace = index;
          fragment.append(button);
        });
      } else {
        model.results.forEach((vector) => {
          const row = document.createElement('div');
          row.className = 'vector-navigator__row';
          const select = makeButton(vector.title, 'vector-navigator__result');
          select.dataset.vectorId = vector.id;
          select.title = vector.title;
          const pinned = model.slots.includes(vector.id);
          const pin = makeButton(pinned ? '★' : '☆', 'vector-navigator__pin');
          pin.dataset.pin = vector.id;
          pin.setAttribute('aria-label', `${pinned ? 'Unpin' : 'Pin'} ${vector.title}`);
          pin.setAttribute('aria-pressed', String(pinned));
          pin.hidden = model.assignSlot !== null;
          row.append(select, pin);
          fragment.append(row);
        });
      }
      results.replaceChildren(fragment);
    }
    results.querySelectorAll('[data-vector-id]').forEach((button) => {
      const selected = button.dataset.vectorId === model.resultId;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-current', String(selected));
    });
  }

  return {
    render,
    open({ search }) {
      if (!dialog.open) dialog.showModal();
      if (search) input.focus({ preventScroll: true });
      else dialog.focus({ preventScroll: true });
    },
    close() { if (dialog.open) dialog.close(); },
    focusSearch() { input.focus({ preventScroll: true }); },
    focusReplacement() { results.querySelector('[data-replace]')?.focus(); },
    isSearchFocused: () => document.activeElement === input,
    isLauncherFocused: () => document.activeElement === launcher,
    revealResult(id) {
      [...results.querySelectorAll('[data-vector-id]')]
        .find((button) => button.dataset.vectorId === id)?.scrollIntoView?.({ block: 'nearest' });
    },
    destroy() {
      abort.abort();
      if (dialog.open) dialog.close();
      host.remove();
    },
  };
}
