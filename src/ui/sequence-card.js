import { escapeHtml } from './card-primitives.js';
import { icon } from './icons.js';

const LABELS = Object.freeze({
  done: 'DONE',
  current: 'NOW',
  next: 'NEXT',
});

export function sequenceCardView({
  title,
  step,
  total,
  state,
  busy = false,
}) {
  const label = LABELS[state] ?? '';
  const completionLabel = state === 'done' ? 'Reopen step' : 'Mark step done';
  const canToggleCompletion = state === 'done' || state === 'current';
  return `
    <article
      class="canvas-card sequence-card sequence-card--${state}"
      data-card-type="action"
      data-sequence-state="${state}"
    >
      <span class="sequence-card__number">${step}</span>
      <strong class="sequence-card__title">${escapeHtml(title)}</strong>
      <div class="sequence-card__footer">
        ${label && canToggleCompletion ? `
          <button
            class="sequence-card__status"
            type="button"
            title="${completionLabel}"
            aria-label="${completionLabel}"
            data-sequence-completion
            ${busy ? 'disabled' : ''}
          >
            ${state === 'done' ? icon('checkmark') : ''}
            <span>${label}</span>
          </button>
        ` : label ? `<span class="sequence-card__status">${label}</span>` : ''}
        ${state === 'current'
          ? `<span class="sequence-card__progress">${step} of ${total}</span>`
          : ''}
      </div>
      <button
        class="sequence-card__open"
        type="button"
        aria-label="Open action"
        data-card-open
      >
        ${icon('chevronRight')}
      </button>
    </article>
  `;
}
