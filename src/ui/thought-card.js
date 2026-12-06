import { cardLoadingAttributes, cardSkeletonView, escapeHtml } from './card-primitives.js';
import { icon } from './icons.js';
import { thoughtCardPresentation, thoughtCardStyle, thoughtCardText } from './thought-card-presentation.js';

export function thoughtCardView({ title, knowledgeKind = 'thought', loading = false }) {
  const presentation = thoughtCardPresentation(knowledgeKind);
  const tag = presentation.kind === 'quote' ? 'blockquote' : 'p';
  const content = loading
    ? cardSkeletonView()
    : `<${tag} class="thought-card__text">${escapeHtml(thoughtCardText(title, presentation.kind))}</${tag}>`;

  return `
    <article class="canvas-card canvas-card--thought" data-card-type="thought"
      data-knowledge-kind="${presentation.kind}" style="${escapeHtml(thoughtCardStyle(presentation))}"${cardLoadingAttributes(loading)}>
      <span class="thought-card__icon" role="img" aria-label="${presentation.label}" title="${presentation.label}">
        ${icon(presentation.icon)}
      </span>
      <div class="thought-card__content">${content}</div>
    </article>
  `;
}
