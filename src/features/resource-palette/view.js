import {
  CARD_TYPE_CONFIG,
  CREATABLE_CARD_TYPES,
  SEARCHABLE_CARD_TYPES,
} from '../../domain/card-types.js';
import { RESOURCE_SEARCH_FILTERS } from '../../domain/resource-search-filters.js';
import { isThoughtKind } from '../../domain/thought-kinds.js';
import { icon } from '../../ui/icons.js';
import { thoughtCardPresentation } from '../../ui/thought-card-presentation.js';
import { findSpatialNeighbor } from '../../ui/spatial-focus.js';
import { CHOOSE_RESOURCE_TYPE_COMMAND_KEY } from './commands.js';
import { RESOURCE_PALETTE_SCREENS } from './state.js';
import { createResourcePaletteMotion } from './motion.js';

const RESULTS_ID = 'resource-palette-results';

function optionId(key) {
  return `resource-palette-option-${key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

function typeCards(group) {
  return CREATABLE_CARD_TYPES
    .filter((kind) => CARD_TYPE_CONFIG[kind].paletteGroup === group)
    .map((kind) => {
      const config = CARD_TYPE_CONFIG[kind];
      return `
        <button class="resource-kind-card" type="button" data-resource-create-kind="${kind}">
          <span class="resource-search-popover__result-icon is-${kind}">${icon(config.icon)}</span>
          <span><strong>${config.label}</strong><small>${config.paletteDescription}</small></span>
          <b aria-hidden="true">›</b>
        </button>
      `;
    })
    .join('');
}

function viewMarkup() {
  return `
    <div class="resource-palette-launcher-shell" data-resource-palette-launcher-shell>
      <button class="resource-palette-launcher" type="button" aria-haspopup="dialog" aria-label="Open resource search" data-resource-palette-launcher>
        <span class="resource-palette-launcher__icon" aria-hidden="true">${icon('search')}</span>
        <span class="resource-palette-launcher__label" data-resource-palette-launcher-label>Search resources…</span>
        <kbd class="resource-palette-launcher__shortcut" aria-hidden="true" data-resource-palette-shortcut>
          <span data-resource-palette-shortcut-modifier></span><span>K</span>
        </kbd>
      </button>
      <button class="resource-palette-launcher-clear" type="button" aria-label="Clear search" data-resource-palette-launcher-clear hidden>${icon('close')}</button>
    </div>

    <dialog class="resource-palette-dialog" aria-label="Find or create a resource" data-resource-palette-dialog>
      <div class="resource-palette-dialog__surface">
        <div class="resource-palette-body">
          <section class="resource-palette-screen is-search" data-resource-palette-search-screen>
            <header class="resource-palette-toolbar">
              <nav class="resource-search-filters" aria-label="Filter resources" data-resource-palette-filters>
                ${RESOURCE_SEARCH_FILTERS.map((filter) => `
                  <button class="resource-search-filter" type="button" data-resource-search-filter="${filter.id}" aria-pressed="false">${filter.label}</button>
                `).join('')}
              </nav>
              <button class="resource-palette-dialog__close" type="button" aria-label="Close resource search" data-resource-palette-close>${icon('close')}</button>
            </header>
            <p class="resource-search-popover__status" role="status" aria-live="polite" data-resource-palette-status></p>
            <div class="resource-search-popover__results" id="${RESULTS_ID}" role="listbox" aria-label="Resources" data-resource-palette-results></div>
            <button class="resource-palette__create-entry" type="button" data-resource-command-key="${CHOOSE_RESOURCE_TYPE_COMMAND_KEY}" hidden>
              <span class="resource-palette__create-entry-icon" aria-hidden="true">${icon('plus')}</span>
              <span>
                <strong data-resource-palette-create-title></strong>
                <small>Choose what this will become</small>
              </span>
              <span class="resource-palette__chevron" aria-hidden="true">›</span>
            </button>
          </section>

          <section class="resource-palette-screen is-types" data-resource-palette-type-screen hidden>
            <header class="resource-palette__header">
              <button type="button" aria-label="Back to search" data-resource-palette-back>${icon('arrow-left')}</button>
              <div>
                <h2 data-resource-palette-create-heading></h2>
                <p>Choose what this will become</p>
              </div>
              <button class="resource-palette-dialog__close" type="button" aria-label="Close resource search" data-resource-palette-close>${icon('close')}</button>
            </header>
            <div class="resource-kind-picker" data-resource-palette-kinds>
              <section class="resource-kind-section" aria-labelledby="resource-kind-quick-heading" data-resource-kind-section>
                <h3 id="resource-kind-quick-heading">QUICK ITEMS</h3>
                <div class="resource-kind-grid is-quick">${typeCards('quick')}</div>
              </section>
              <section class="resource-kind-section" aria-labelledby="resource-kind-strategic-heading" data-resource-kind-section>
                <h3 id="resource-kind-strategic-heading">STRATEGIC ITEMS</h3>
                <div class="resource-kind-grid is-strategic">${typeCards('strategic')}</div>
              </section>
              <section class="resource-kind-section" aria-labelledby="resource-kind-canvas-heading" data-resource-kind-section>
                <h3 id="resource-kind-canvas-heading">CANVAS</h3>
                <div class="resource-kind-grid is-canvas">${typeCards('canvas')}</div>
              </section>
            </div>
            <p class="resource-kind-picker__error" role="status" aria-live="polite" data-resource-palette-create-error hidden></p>
          </section>
        </div>

        <div class="resource-palette-searchbar" data-resource-palette-searchbar>
          <span class="resource-palette-searchbar__icon" aria-hidden="true">${icon('search')}</span>
          <input
            class="resource-palette-searchbar__input"
            type="search"
            aria-label="Search resources"
            placeholder="Search resources…"
            autocomplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="${RESULTS_ID}"
            aria-expanded="false"
            data-resource-palette-input
          >
          <div class="resource-search-shortcuts" aria-hidden="true" data-resource-palette-shortcuts>
            <span><span class="resource-search-shortcuts__keys"><kbd>↑</kbd><kbd>↓</kbd></span>Navigate</span>
            <span><kbd>Enter</kbd><span data-resource-palette-primary-label>Select</span></span>
          </div>
          <div class="resource-kind-shortcuts" aria-hidden="true" data-resource-palette-type-shortcuts hidden>
            <span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd>Navigate</span>
            <span><kbd>Enter</kbd>Select</span>
            <span><kbd>Esc</kbd>Back</span>
          </div>
          <button class="resource-palette-searchbar__clear" type="button" aria-label="Clear search" data-resource-palette-clear hidden>${icon('close')}</button>
        </div>
      </div>
    </dialog>
  `;
}

export function createResourcePaletteView(host, handlers) {
  host.innerHTML = viewMarkup();
  const listenerController = new AbortController();
  const listenerOptions = { signal: listenerController.signal };
  const launcherShell = host.querySelector('[data-resource-palette-launcher-shell]');
  const launcher = host.querySelector('[data-resource-palette-launcher]');
  const launcherLabel = host.querySelector('[data-resource-palette-launcher-label]');
  const launcherShortcut = host.querySelector('[data-resource-palette-shortcut]');
  const launcherClear = host.querySelector('[data-resource-palette-launcher-clear]');
  const shortcutModifier = host.querySelector('[data-resource-palette-shortcut-modifier]');
  const dialog = host.querySelector('[data-resource-palette-dialog]');
  const input = host.querySelector('[data-resource-palette-input]');
  const clear = host.querySelector('[data-resource-palette-clear]');
  const closeButtons = [...host.querySelectorAll('[data-resource-palette-close]')];
  const searchScreen = host.querySelector('[data-resource-palette-search-screen]');
  const typeScreen = host.querySelector('[data-resource-palette-type-screen]');
  const filters = host.querySelector('[data-resource-palette-filters]');
  const filterButtons = [...host.querySelectorAll('[data-resource-search-filter]')];
  const status = host.querySelector('[data-resource-palette-status]');
  const results = host.querySelector('[data-resource-palette-results]');
  const createEntry = host.querySelector(`[data-resource-command-key="${CHOOSE_RESOURCE_TYPE_COMMAND_KEY}"]`);
  const createTitle = host.querySelector('[data-resource-palette-create-title]');
  const primaryLabel = host.querySelector('[data-resource-palette-primary-label]');
  const shortcuts = host.querySelector('[data-resource-palette-shortcuts]');
  const typeShortcuts = host.querySelector('[data-resource-palette-type-shortcuts]');
  const back = host.querySelector('[data-resource-palette-back]');
  const createHeading = host.querySelector('[data-resource-palette-create-heading]');
  const kinds = host.querySelector('[data-resource-palette-kinds]');
  const kindButtons = [...host.querySelectorAll('[data-resource-create-kind]')];
  const kindSections = [...host.querySelectorAll('[data-resource-kind-section]')];
  const createError = host.querySelector('[data-resource-palette-create-error]');
  const motion = createResourcePaletteMotion({
    dialog,
    launcherShell,
    surface: dialog.querySelector('.resource-palette-dialog__surface'),
    content: dialog.querySelector('.resource-palette-body'),
  });

  const platform = navigator.userAgentData?.platform ?? navigator.platform ?? '';
  shortcutModifier.textContent = /Mac|iPhone|iPad|iPod/i.test(platform) ? '⌘' : 'Ctrl';

  launcher.addEventListener('click', handlers.onOpen, listenerOptions);
  launcherClear.addEventListener('click', handlers.onClearLauncher, listenerOptions);
  input.addEventListener('input', () => {
    if (!input.readOnly && !input.disabled) handlers.onQuery(input.value);
  }, listenerOptions);
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      handlers.onEscape();
      return;
    }
    if (input.readOnly || input.disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      handlers.onMove(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      handlers.onActivate();
    }
  }, listenerOptions);
  clear.addEventListener('click', () => handlers.onQuery(''), listenerOptions);
  closeButtons.forEach((button) => {
    button.addEventListener('click', handlers.onClose, listenerOptions);
  });
  filters.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-resource-search-filter]')) event.preventDefault();
  }, listenerOptions);
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-resource-search-filter]');
    if (button) handlers.onFilter(button.dataset.resourceSearchFilter);
  }, listenerOptions);
  results.addEventListener('pointerover', (event) => {
    const button = event.target.closest('[data-resource-command-key]');
    if (button && !button.disabled) handlers.onSelect(button.dataset.resourceCommandKey);
  }, listenerOptions);
  results.addEventListener('click', (event) => {
    const button = event.target.closest('[data-resource-command-key]');
    if (button && !button.disabled) handlers.onActivate(button.dataset.resourceCommandKey);
  }, listenerOptions);
  createEntry.addEventListener('pointerover', () => {
    handlers.onSelect(CHOOSE_RESOURCE_TYPE_COMMAND_KEY);
  }, listenerOptions);
  createEntry.addEventListener('click', () => {
    handlers.onActivate(CHOOSE_RESOURCE_TYPE_COMMAND_KEY);
  }, listenerOptions);
  results.addEventListener('scroll', () => {
    handlers.onScroll(results.scrollTop);
  }, listenerOptions);
  back.addEventListener('click', handlers.onBack, listenerOptions);
  kinds.addEventListener('click', (event) => {
    const button = event.target.closest('[data-resource-create-kind]');
    if (button && !button.disabled) handlers.onCreate(button.dataset.resourceCreateKind);
  }, listenerOptions);
  kinds.addEventListener('keydown', (event) => {
    const next = findSpatialNeighbor(kindButtons, document.activeElement, event.key);
    if (!next) return;
    event.preventDefault();
    next.focus();
  }, listenerOptions);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    handlers.onEscape();
  }, listenerOptions);
  dialog.addEventListener('pointerdown', (event) => {
    if (event.target === dialog) handlers.onClose();
  }, listenerOptions);
  document.addEventListener('keydown', (event) => {
    if (
      (event.metaKey || event.ctrlKey)
      && !event.altKey
      && event.code === 'KeyK'
    ) {
      if (launcher.disabled) return;
      event.preventDefault();
      handlers.onOpen();
    }
  }, listenerOptions);

  function renderResults(model) {
    const fragment = document.createDocumentFragment();
    SEARCHABLE_CARD_TYPES.forEach((kind) => {
      const resources = model.results.filter((resource) => resource.kind === kind);
      if (!resources.length) return;
      const config = CARD_TYPE_CONFIG[kind];
      const group = document.createElement('section');
      group.className = 'resource-search-popover__group';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', config.pluralLabel);
      const heading = document.createElement('h3');
      heading.textContent = config.pluralLabel;
      group.append(heading);

      resources.forEach((resource) => {
        const key = `${resource.kind}:${resource.resource_id}`;
        const added = model.isAdded(resource);
        const selected = model.selectedCommandKey === key;
        const pending = model.pendingKey === key;
        const recent = model.recentKey === key;
        const button = document.createElement('button');
        button.type = 'button';
        button.id = optionId(key);
        button.className = 'resource-search-popover__result';
        button.dataset.resourceCommandKey = key;
        button.setAttribute('role', 'option');
        button.setAttribute('aria-selected', String(selected));
        button.setAttribute('aria-label', added
          ? `${resource.title}, already added`
          : model.placeLabel(resource));
        button.classList.toggle('is-selected', selected);
        button.classList.toggle('is-added', added);
        button.classList.toggle('is-pending', pending);
        button.classList.toggle('is-recent', recent);
        button.disabled = added || model.busy;
        button.setAttribute('aria-busy', String(pending));

        const thought = kind === 'thought' && isThoughtKind(resource.knowledge_kind)
          ? thoughtCardPresentation(resource.knowledge_kind)
          : null;
        if (thought) button.setAttribute('aria-description', thought.label);
        const resourceIcon = document.createElement('span');
        resourceIcon.className = `resource-search-popover__result-icon is-${resource.kind}`;
        resourceIcon.innerHTML = icon(thought?.icon ?? config.icon);
        const copy = document.createElement('span');
        copy.className = 'resource-search-popover__result-copy';
        const title = document.createElement('strong');
        title.textContent = resource.title;
        const meta = document.createElement('small');
        meta.textContent = thought?.label ?? resource.detail;
        copy.append(title, meta);
        const action = document.createElement('span');
        action.className = 'resource-search-popover__result-action';
        action.classList.toggle('is-added', added);
        action.setAttribute('aria-hidden', 'true');
        if (added) action.innerHTML = `${icon('checkmark')}<span>${model.addedLabel}</span>`;
        else if (pending) action.innerHTML = '<span class="resource-placement-spinner"></span>';
        else action.innerHTML = icon('plus');
        button.append(resourceIcon, copy, action);
        group.append(button);
      });
      fragment.append(group);
    });
    results.replaceChildren(fragment);
    results.scrollTop = model.scrollTop;
  }

  function setSelectedCommand(selectedKey) {
    if (!motion.isOpenRequested() || searchScreen.hidden) selectedKey = null;
    host.querySelectorAll('[data-resource-command-key]').forEach((button) => {
      const selected = button.dataset.resourceCommandKey === selectedKey;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-selected', String(selected));
    });
    const activeOption = selectedKey ? optionId(selectedKey) : null;
    if (activeOption && host.querySelector(`#${activeOption}`)) {
      input.setAttribute('aria-activedescendant', activeOption);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function render(model) {
    const isSearch = model.screen === RESOURCE_PALETTE_SCREENS.SEARCH;
    launcher.disabled = model.disabled;
    launcherLabel.textContent = model.query || 'Search resources…';
    const hasQuery = Boolean(model.query);
    launcherShortcut.hidden = hasQuery;
    launcherClear.hidden = !hasQuery;
    launcherClear.disabled = model.disabled;
    launcher.setAttribute('aria-label', model.query
      ? `Open resource search. Current query: ${model.query}`
      : 'Open resource search');
    if (!model.open && dialog.open) {
      // Preserve the visible screen while it collapses, including during async updates.
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      motion.setOpen(false);
      return;
    }
    if (input.value !== model.query) input.value = model.query;
    input.readOnly = !isSearch;
    input.tabIndex = isSearch ? 0 : -1;
    input.setAttribute('aria-label', isSearch ? 'Search resources' : 'Resource title');
    input.setAttribute('aria-expanded', String(model.open && isSearch));
    input.setAttribute('aria-autocomplete', isSearch ? 'list' : 'none');
    input.disabled = model.disabled || model.busy;
    clear.hidden = !isSearch || !model.query;
    clear.disabled = model.disabled || model.busy;
    closeButtons.forEach((button) => { button.disabled = false; });
    searchScreen.hidden = !isSearch;
    typeScreen.hidden = isSearch;
    shortcuts.hidden = !isSearch;
    typeShortcuts.hidden = isSearch;
    filters.hidden = !model.showFilters;
    filterButtons.forEach((button) => {
      const active = button.dataset.resourceSearchFilter === model.activeFilter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      button.disabled = model.busy;
    });
    status.textContent = model.statusText;
    renderResults(model);
    const createSelected = model.selectedCommandKey === CHOOSE_RESOURCE_TYPE_COMMAND_KEY;
    createEntry.hidden = !model.canCreate;
    createEntry.disabled = model.busy;
    createEntry.classList.toggle('is-selected', createSelected);
    createEntry.setAttribute('aria-selected', String(createSelected));
    createTitle.textContent = `Create “${model.query.trim()}”…`;
    primaryLabel.textContent = model.primaryLabel;
    shortcuts.classList.toggle('is-disabled', !model.selectedCommandKey);
    createHeading.textContent = `Create “${model.query.trim()}”`;
    kindButtons.forEach((button) => {
      const option = model.creationOptions.find(
        ({ kind }) => kind === button.dataset.resourceCreateKind,
      );
      const selected = model.selectedKind === button.dataset.resourceCreateKind;
      button.hidden = !option;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-busy', String(selected && model.busy));
      button.disabled = model.busy || !option?.canCreate;
      button.title = option?.tooLong
        ? `Maximum ${option.maximumLength} characters.`
        : '';
    });
    kindSections.forEach((section) => {
      section.hidden = ![...section.querySelectorAll('[data-resource-create-kind]')]
        .some((button) => !button.hidden);
    });
    createError.textContent = model.actionError?.message ?? '';
    createError.hidden = !model.actionError;
    motion.setOpen(model.open);
    setSelectedCommand(isSearch ? model.selectedCommandKey : null);
  }

  return {
    render,
    setSelectedCommand,
    focusSearch() {
      window.requestAnimationFrame(() => {
        if (!listenerController.signal.aborted && motion.isOpenRequested() && !input.readOnly && !input.disabled) {
          input.focus({ preventScroll: true });
        }
      });
    },
    focusFirstType() {
      window.requestAnimationFrame(() => {
        if (listenerController.signal.aborted || !motion.isOpenRequested() || typeScreen.hidden) return;
        const target = kindButtons.find((button) => !button.hidden && !button.disabled) ?? back;
        target.focus({ preventScroll: true });
      });
    },
    focusLauncher() {
      motion.whenClosed(() => {
        window.requestAnimationFrame(() => {
          if (!listenerController.signal.aborted && !motion.isOpenRequested() && !dialog.open && !launcher.disabled) {
            launcher.focus({ preventScroll: true });
          }
        });
      });
    },
    scrollSelectedIntoView() {
      window.requestAnimationFrame(() => {
        if (listenerController.signal.aborted || !motion.isOpenRequested() || searchScreen.hidden) return;
        // Only the result list scrolls. Create and the bottom input are fixed rows.
        const selected = results.querySelector('.is-selected');
        if (!selected) return;
        const viewport = results.getBoundingClientRect();
        const option = selected.getBoundingClientRect();
        if (option.top < viewport.top) results.scrollTop += option.top - viewport.top;
        else if (option.bottom > viewport.bottom) results.scrollTop += option.bottom - viewport.bottom;
      });
    },
    readScrollTop: () => results.scrollTop,
    destroy() {
      listenerController.abort();
      motion.destroy();
      host.replaceChildren();
    },
  };
}
