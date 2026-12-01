import { CARD_TYPE_CONFIG, CARD_TYPES } from '../../domain/card-types.js';
import { icon } from '../../ui/icons.js';

const RESULTS_ID = 'decomposition-step-picker-results';

function commandId(key) {
  return `decomposition-step-command-${key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

function markup() {
  return `
    <dialog class="decomposition-step-picker" aria-labelledby="decomposition-step-picker-title" data-step-picker-dialog>
      <div class="decomposition-step-picker__surface">
        <header class="decomposition-step-picker__header">
          <span class="decomposition-step-picker__heading-icon" aria-hidden="true">${icon('hierarchy')}</span>
          <div class="decomposition-step-picker__heading-copy">
            <h2 id="decomposition-step-picker-title">Add step</h2>
            <p>Choose an existing action or create a new one</p>
          </div>
          <button class="decomposition-step-picker__close" type="button" aria-label="Close Add step" data-step-picker-close>${icon('close')}</button>
        </header>

        <div class="decomposition-step-picker__search">
          <span aria-hidden="true">${icon('search')}</span>
          <input
            type="search"
            placeholder="Search or create an Action…"
            autocomplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="${RESULTS_ID}"
            aria-expanded="true"
            data-step-picker-input
          >
          <button type="button" aria-label="Clear search" data-step-picker-clear hidden>${icon('close')}</button>
        </div>

        <section class="decomposition-step-picker__content">
          <h3>ACTIONS</h3>
          <p class="decomposition-step-picker__status" role="status" aria-live="polite" data-step-picker-status></p>
          <div class="decomposition-step-picker__results" id="${RESULTS_ID}" role="listbox" aria-label="Actions" data-step-picker-results></div>
          <div class="decomposition-step-picker__create-slot" data-step-picker-create-slot></div>
        </section>

        <footer class="decomposition-step-picker__footer" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
          <span><kbd>Enter</kbd> Add</span>
          <span><kbd>Esc</kbd> Close</span>
        </footer>
      </div>
    </dialog>
  `;
}

function setDialogOpen(dialog, open) {
  if (open && !dialog.open) {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  } else if (!open && dialog.open) {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
}

function actionIcon() {
  return icon(CARD_TYPE_CONFIG[CARD_TYPES.ACTION].icon);
}

export function createDecompositionStepPickerView(host, handlers) {
  host.innerHTML = markup();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const dialog = host.querySelector('[data-step-picker-dialog]');
  const input = host.querySelector('[data-step-picker-input]');
  const clear = host.querySelector('[data-step-picker-clear]');
  const close = host.querySelector('[data-step-picker-close]');
  const status = host.querySelector('[data-step-picker-status]');
  const results = host.querySelector('[data-step-picker-results]');
  const createSlot = host.querySelector('[data-step-picker-create-slot]');

  input.addEventListener('input', () => handlers.onQuery(input.value), options);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      handlers.onMove(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      handlers.onActivate();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      handlers.onClose();
    }
  }, options);
  clear.addEventListener('click', () => handlers.onQuery(''), options);
  close.addEventListener('click', () => handlers.onClose(), options);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    handlers.onClose();
  }, options);
  dialog.addEventListener('pointerdown', (event) => {
    if (event.target === dialog) handlers.onClose();
  }, options);
  [results, createSlot].forEach((container) => {
    container.addEventListener('pointerover', (event) => {
      const command = event.target.closest('[data-step-command-key]');
      if (command && !command.disabled) {
        handlers.onSelect(command.dataset.stepCommandKey);
      }
    }, options);
    container.addEventListener('click', (event) => {
      const command = event.target.closest('[data-step-command-key]');
      if (command && !command.disabled) {
        handlers.onActivate(command.dataset.stepCommandKey);
      }
    }, options);
  });
  results.addEventListener('scroll', () => handlers.onScroll(results.scrollTop), options);

  function resultButton(command, model) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = commandId(command.key);
    button.className = 'decomposition-step-picker__result';
    button.dataset.stepCommandKey = command.key;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(command.key === model.selectedKey));
    button.classList.toggle('is-selected', command.key === model.selectedKey);
    button.classList.toggle('is-added', command.added);
    button.classList.toggle('is-pending', command.pending);
    button.classList.toggle('is-recent', command.recent);
    button.disabled = command.added || model.busy || model.disabled;

    const resourceIcon = document.createElement('span');
    resourceIcon.className = 'decomposition-step-picker__result-icon';
    resourceIcon.innerHTML = actionIcon();

    const copy = document.createElement('span');
    copy.className = 'decomposition-step-picker__result-copy';
    const title = document.createElement('strong');
    title.textContent = command.resource.title;
    const detail = document.createElement('small');
    detail.textContent = command.added ? 'Already a step' : 'Action';
    copy.append(title, detail);

    const action = document.createElement('span');
    action.className = 'decomposition-step-picker__result-action';
    if (command.pending) {
      action.innerHTML = '<span class="decomposition-step-picker__spinner"></span>';
    } else if (command.added) {
      action.innerHTML = `${icon('checkmark')}<span>Added</span>`;
    } else {
      action.innerHTML = icon('plus');
    }

    button.append(resourceIcon, copy, action);
    return button;
  }

  function createButton(command, model) {
    if (!command) return null;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = commandId(command.key);
    button.className = 'decomposition-step-picker__create';
    button.dataset.stepCommandKey = command.key;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(command.key === model.selectedKey));
    button.classList.toggle('is-selected', command.key === model.selectedKey);
    button.disabled = model.busy || model.disabled;

    const plus = document.createElement('span');
    plus.className = 'decomposition-step-picker__create-icon';
    plus.innerHTML = icon('plus');
    const copy = document.createElement('span');
    copy.className = 'decomposition-step-picker__result-copy';
    const title = document.createElement('strong');
    title.textContent = `Create “${command.proposal.title}”`;
    const detail = document.createElement('small');
    detail.textContent = 'New Action · Add as a step';
    copy.append(title, detail);
    const hint = document.createElement('kbd');
    hint.textContent = 'Enter';
    button.append(plus, copy, hint);
    return button;
  }

  function setSelected(selectedKey) {
    host.querySelectorAll('[data-step-command-key]').forEach((button) => {
      const selected = button.dataset.stepCommandKey === selectedKey;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-selected', String(selected));
    });
    const id = selectedKey ? commandId(selectedKey) : null;
    if (id && host.querySelector(`#${id}`)) input.setAttribute('aria-activedescendant', id);
    else input.removeAttribute('aria-activedescendant');
  }

  function render(model) {
    setDialogOpen(dialog, model.open);
    if (input.value !== model.query) input.value = model.query;
    input.disabled = model.disabled || model.busy;
    clear.hidden = !model.query;
    clear.disabled = model.busy;
    close.disabled = false;
    status.textContent = model.statusText;

    const fragment = document.createDocumentFragment();
    model.existingCommands.forEach((command) => {
      fragment.append(resultButton(command, model));
    });
    results.replaceChildren(fragment);
    results.scrollTop = model.scrollTop;

    const create = createButton(model.createCommand, model);
    createSlot.replaceChildren(...(create ? [create] : []));
    createSlot.hidden = !create;
    setSelected(model.selectedKey);
  }

  return Object.freeze({
    destroy() {
      listeners.abort();
      setDialogOpen(dialog, false);
      host.replaceChildren();
    },
    focusSearch() {
      window.requestAnimationFrame(() => input.focus());
    },
    readScrollTop: () => results.scrollTop,
    render,
    scrollSelectedIntoView() {
      window.requestAnimationFrame(() => {
        dialog.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
      });
    },
  });
}
