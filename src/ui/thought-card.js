import { cardLoadingAttributes, cardSkeletonView, escapeHtml } from './card-primitives.js';
import { icon } from './icons.js';
import { thoughtCardPresentation, thoughtCardStyle, thoughtCardContent } from './thought-card-presentation.js';

export function thoughtCardView({ title, knowledgeKind = 'thought', link = null, loading = false }) {
  const presentation = thoughtCardPresentation(knowledgeKind);
  const details = thoughtCardContent(title, presentation.kind, loading ? null : link);
  const tag = presentation.kind === 'quote' ? 'blockquote' : 'p';
  const content = loading
    ? cardSkeletonView()
    : details.link
      ? `<a class="thought-card__text thought-card__link" href="${escapeHtml(details.link.url)}" target="_blank" rel="noopener noreferrer" draggable="false">${escapeHtml(details.text)}</a>
         <span class="thought-card__domain">${escapeHtml(details.link.domain)}</span>`
      : `<${tag} class="thought-card__text">${escapeHtml(details.text)}</${tag}>`;

  return `
    <article class="canvas-card canvas-card--thought" data-card-type="thought"
      data-knowledge-kind="${presentation.kind}" data-has-link="${Boolean(details.link)}" style="${escapeHtml(thoughtCardStyle(presentation))}"${cardLoadingAttributes(loading)}>
      <span class="thought-card__icon" role="img" aria-label="${presentation.label}" title="${presentation.label}">
        ${icon(presentation.icon)}
      </span>
      <div class="thought-card__content">${content}</div>
      ${details.link ? `<a class="thought-card__external" href="${escapeHtml(details.link.url)}" target="_blank" rel="noopener noreferrer" draggable="false" aria-label="Open link in a new tab">${icon('externalLink')}</a>` : ''}
    </article>
  `;
}
