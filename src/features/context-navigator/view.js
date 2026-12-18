import { icon } from '../../ui/icons.js';
import { LABEL_RADIUS, MENU_SIZE, sectorOutline, sectorPolygon } from './model.js';

export function createContextNavigatorView(mountPoint, handlers) {
  const document = mountPoint.ownerDocument;
  const window = document.defaultView;
  const abort = new window.AbortController();
  const options = { signal: abort.signal };
  const host = document.createElement('div');
  host.className = 'context-navigator';
  host.innerHTML = `
    <button class="context-navigator__launcher" type="button" aria-haspopup="dialog" aria-expanded="false" hidden>
      ${icon('context')}<span>Contexts</span><kbd>C</kbd>
    </button>
    <nav class="context-shortcuts" aria-label="Pinned contexts" hidden></nav>
    <dialog class="context-navigator__dialog" aria-label="Context navigator" tabindex="-1">
      <section class="context-navigator__panel">
        <div class="context-navigator__ring" aria-label="Context shortcuts"></div>
        <div class="context-navigator__center">
          <div class="context-navigator__heading">
            <div><small data-caption>Your canvas</small><h2>Contexts</h2></div>
            <button type="button" class="context-navigator__close" aria-label="Close context navigator">${icon('close')}</button>
          </div>
          <label class="context-navigator__search">
            ${icon('search')}
            <input type="search" placeholder="Find a context…" aria-label="Find a context" autocomplete="off" />
            <button type="button" class="context-navigator__search-clear" aria-label="Clear context search" hidden>${icon('close')}</button>
          </label>
          <button type="button" class="context-navigator__back" aria-label="Back to previous canvas view" title="Back to previous view">${icon('arrow-left')}<span>Previous view</span></button>
        </div>
        <div class="context-navigator__list" data-native-scroll hidden>
          <div class="context-navigator__list-heading"><span data-list-label>All contexts</span><button type="button" data-cancel-assignment hidden>Cancel</button></div>
          <div class="context-navigator__results"></div>
        </div>
        <p class="context-navigator__status" role="status" aria-live="polite"></p>
      </section>
      <p class="context-navigator__hint"><span></span><small>Esc to close</small></p>
    </dialog>`;
  mountPoint.append(host);
  const find = (selector) => host.querySelector(selector);
  const launcher = find('.context-navigator__launcher');
  const shortcuts = find('.context-shortcuts');
  let shortcutSignature = '';
  const dialog = find('dialog');
  const panel = find('.context-navigator__panel');
  const ring = find('.context-navigator__ring');
  const input = find('input');
  const clear = find('.context-navigator__search-clear');
  const back = find('.context-navigator__back');
  const list = find('.context-navigator__list');
  const results = find('.context-navigator__results');
  const listLabel = find('[data-list-label]');
  const cancelAssignment = find('[data-cancel-assignment]');
  const heading = find('h2');
  const caption = find('[data-caption]');
  const hint = find('.context-navigator__hint');
  let resultsSignature = '';
  const outlines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  outlines.setAttribute('viewBox', `0 0 ${MENU_SIZE} ${MENU_SIZE}`);
  outlines.setAttribute('aria-hidden', 'true');
  outlines.classList.add('context-navigator__outlines');

  const sectors = Array.from({ length: 6 }, (_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'context-navigator__sector';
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
  find('.context-navigator__close').addEventListener('click', handlers.onClose, options);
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
    else if (button.dataset.contextId) handlers.onSelect(button.dataset.contextId);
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
    const pinned = model.slots.map(id => model.contexts.find(v => v.id === id)).filter(Boolean);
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
    caption.textContent = showList ? 'Jump to a context' : model.lastVisitedTitle ? 'Last visited' : 'Your canvas';
    heading.textContent = showList ? 'Contexts' : model.lastVisitedTitle ?? 'Contexts';
    heading.title = heading.textContent;
    back.disabled = !model.canGoBack;
    hint.querySelector('span').textContent = model.mode === 'hold'
      ? 'Move to a context · release C to go' : 'Choose a shortcut or search all contexts';
    sectors.forEach(({ button, label, outline }, index) => {
      const context = model.contexts.find(({ id }) => id === model.slots[index]);
      label.textContent = context?.title ?? '+ Pin context';
      button.title = context?.title ?? `Choose context for shortcut ${index + 1}`;
      button.setAttribute('aria-label', button.title);
      button.classList.toggle('is-empty', !context);
      button.classList.toggle('is-selected', Boolean(context && context.id === model.selectedId));
      outline.classList.toggle('is-selected', Boolean(context && context.id === model.selectedId));
    });
    cancelAssignment.hidden = model.assignSlot === null && !model.replaceId;
    listLabel.textContent = model.replaceId ? 'Choose a shortcut to replace'
      : model.assignSlot !== null ? `Choose context for shortcut ${model.assignSlot + 1}`
      : `${model.results.length} ${model.results.length === 1 ? 'context' : 'contexts'} · pin up to six`;
    find('.context-navigator__status').textContent = model.error || (model.results.length ? '' : model.query ? 'No matching contexts.' : 'No contexts on this canvas yet.');

    // Hover selection must not replace focused controls or reset list scroll.
    const signature = JSON.stringify([model.results, model.slots, model.replaceId, model.assignSlot]);
    if (signature !== resultsSignature) {
      resultsSignature = signature;
      const fragment = document.createDocumentFragment();
      if (model.replaceId) {
        model.slots.forEach((id, index) => {
          const title = model.contexts.find((context) => context.id === id)?.title ?? 'Empty shortcut';
          const button = makeButton(`${index + 1}. ${title}`, 'context-navigator__result');
          button.dataset.replace = index;
          fragment.append(button);
        });
      } else {
        model.results.forEach((context) => {
          const row = document.createElement('div');
          row.className = 'context-navigator__row';
          const select = makeButton(context.title, 'context-navigator__result');
          select.dataset.contextId = context.id;
          select.title = context.title;
          const pinned = model.slots.includes(context.id);
          const pin = makeButton(pinned ? '★' : '☆', 'context-navigator__pin');
          pin.dataset.pin = context.id;
          pin.setAttribute('aria-label', `${pinned ? 'Unpin' : 'Pin'} ${context.title}`);
          pin.setAttribute('aria-pressed', String(pinned));
          pin.hidden = model.assignSlot !== null;
          row.append(select, pin);
          fragment.append(row);
        });
      }
      results.replaceChildren(fragment);
    }
    results.querySelectorAll('[data-context-id]').forEach((button) => {
      const selected = button.dataset.contextId === model.resultId;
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
      [...results.querySelectorAll('[data-context-id]')]
        .find((button) => button.dataset.contextId === id)?.scrollIntoView?.({ block: 'nearest' });
    },
    destroy() {
      abort.abort();
      if (dialog.open) dialog.close();
      host.remove();
    },
  };
}
