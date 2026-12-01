import {
  cardLoadingAttributes,
  cardSkeletonView,
  escapeHtml,
} from './card-primitives.js';
import { icon } from './icons.js';

const ROLES = new Set(['root', 'step']);

export function decompositionCardView({
  title,
  role = 'step',
  loading = false,
  canOpen = true,
}) {
  const resolvedRole = ROLES.has(role) ? role : 'step';
  const content = loading ? cardSkeletonView() : escapeHtml(title);

  return `
    <article
      class="canvas-card decomposition-card decomposition-card--${resolvedRole}"
      data-card-type="action"
      ${cardLoadingAttributes(loading)}
    >
      <div class="decomposition-card__content">
        <span class="decomposition-card__label">Action</span>
        <strong class="decomposition-card__title">${content}</strong>
      </div>
      <button
        class="decomposition-card__open"
        type="button"
        aria-label="Open action"
        data-card-open
        ${canOpen && !loading ? '' : 'disabled'}
      >
        ${icon('chevronRight')}
      </button>
    </article>
  `;
}
