import { THOUGHT_KINDS, isThoughtKind } from '../domain/thought-kinds.js';
import { thoughtCardPresentation } from './thought-card-presentation.js';
import { icon } from './icons.js';

let pickerId = 0;

// Draft-only UI. The editor owns persistence, errors and the selected value.
export function createThoughtKindPicker({ root, onChange }) {
  const document = root.ownerDocument;
  const id = `thought-kind-picker-${++pickerId}`;
  root.innerHTML = `
    <button class="thought-kind-picker__trigger" type="button"
      aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}"></button>
    <div class="thought-kind-picker__menu" hidden>
     <div class="thought-kind-picker__options" id="${id}" role="listbox" aria-label="Thought type">
      ${THOUGHT_KINDS.map((kind) => {
        const presentation = thoughtCardPresentation(kind);
        return `<button class="thought-kind-picker__option" type="button" role="option"
          data-thought-kind="${kind}" aria-selected="false" tabindex="-1">
          ${icon(presentation.icon)}<span>${presentation.label}</span>
          <span class="thought-kind-picker__check" aria-hidden="true">${icon('checkmark')}</span>
        </button>`;
      }).join('')}
     </div>
    </div>`;
  const trigger = root.querySelector('.thought-kind-picker__trigger');
  const menu = root.querySelector('.thought-kind-picker__menu');
  const options = [...menu.querySelectorAll('[role="option"]')];
  let value = 'thought';
  let disabled = false;

  function isOpen() { return !menu.hidden; }

  function close({ restoreFocus = false } = {}) {
    const wasOpen = isOpen();
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outsidePointerDown);
    if (wasOpen && restoreFocus && !disabled) trigger.focus();
  }

  function focusOption(index) {
    options.forEach((option, position) => { option.tabIndex = position === index ? 0 : -1; });
    options[index].focus();
  }

  function open() {
    if (disabled || root.hidden) return;
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    focusOption(Math.max(0, THOUGHT_KINDS.indexOf(value)));
    document.addEventListener('pointerdown', outsidePointerDown);
  }

  function outsidePointerDown(event) {
    if (!root.contains(event.target)) close();
  }

  function choose(kind) {
    if (disabled) return;
    close({ restoreFocus: true });
    onChange(kind);
  }

  function click(event) {
    if (trigger.contains(event.target)) {
      if (isOpen()) close({ restoreFocus: true });
      else open();
      return;
    }
    const option = event.target.closest('[data-thought-kind]');
    if (option && menu.contains(option)) choose(option.dataset.thoughtKind);
  }

  function keydown(event) {
    if (event.key === 'Escape' && isOpen()) {
      event.preventDefault();
      event.stopPropagation();
      close({ restoreFocus: true });
      return;
    }
    if (event.target === trigger && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      open();
      return;
    }
    const index = options.indexOf(event.target);
    if (!isOpen() || index < 0) return;
    const destination = {
      ArrowRight: index + 1, ArrowLeft: index - 1,
      ArrowDown: index + 2, ArrowUp: index - 2,
      Home: 0, End: options.length - 1,
    }[event.key];
    if (destination !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      focusOption(Math.max(0, Math.min(options.length - 1, destination)));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      choose(event.target.dataset.thoughtKind);
    }
  }

  function focusout(event) {
    if (event.relatedTarget && !root.contains(event.relatedTarget)) close();
  }

  function render({ value: nextValue, disabled: nextDisabled = false }) {
    value = nextValue;
    disabled = nextDisabled;
    const presentation = thoughtCardPresentation(value);
    const label = isThoughtKind(value) ? presentation.label : 'Other type';
    trigger.innerHTML = `${icon(presentation.icon)}<span>${label}</span>${icon('chevronDown')}`;
    trigger.setAttribute('aria-label', `Thought type: ${label}`);
    trigger.disabled = disabled;
    options.forEach((option) => {
      option.setAttribute('aria-selected', String(option.dataset.thoughtKind === value));
      option.disabled = disabled;
    });
    if (disabled || root.hidden) close();
  }

  root.addEventListener('click', click);
  root.addEventListener('keydown', keydown);
  root.addEventListener('focusout', focusout);
  render({ value });
  return Object.freeze({
    render, open, close, isOpen,
    destroy() {
      close();
      root.removeEventListener('click', click);
      root.removeEventListener('keydown', keydown);
      root.removeEventListener('focusout', focusout);
      root.replaceChildren();
    },
  });
}
