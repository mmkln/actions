import { cardLoadingAttributes, cardSkeletonView, escapeHtml } from './card-primitives.js';
import { icon } from './icons.js';
import { thoughtCardContent } from './thought-card-presentation.js';
import { TICKET } from '../canvas/membrane/ticket-geometry.js';

export function membraneStubView(appearance) {
  if (appearance?.layout !== 'ticket') return '';
  return `<span class="ticket-stub" aria-hidden="true">${icon(appearance.icon)}</span>`;
}

// Cards live in world coordinates; the editor and ghost use screen coordinates.
export function applyTicketLayout(element, scaleX = 1, scaleY = 1) {
  const { stub, notch, gap, right } = TICKET;
  element.style.setProperty('--ticket-stub', stub * scaleX + 'px');
  element.style.setProperty('--ticket-notch', notch * scaleY + 'px');
  element.style.setProperty('--ticket-start', (stub + gap) * scaleX + 'px');
  element.style.setProperty('--ticket-end', right * scaleX + 'px');
}

export function membraneLabelView(appearance) {
  if (!appearance?.icon && !appearance?.label) return '';
  const { icon: name, iconLabel, label } = appearance;
  const image = name && appearance.layout !== 'ticket'
    ? `<span role="img" aria-label="${escapeHtml(iconLabel)}">${icon(name)}</span>` : '';
  return `<small class="membrane-label">${image}${escapeHtml(label ?? '')}</small>`;
}

function membraneContentView({ type, title, knowledgeKind, link, loading }) {
  if (loading) return cardSkeletonView();
  const details = type === 'thought' ? thoughtCardContent(title, knowledgeKind, link) : { text: title };
  const text = escapeHtml(details.text);
  if (details.link) {
    return `
      <a class="membrane-title membrane-link" href="${escapeHtml(details.link.url)}"
        title="${text}" target="_blank" rel="noopener noreferrer" draggable="false">${text} ${icon('externalLink')}</a>
      <span class="membrane-domain">${escapeHtml(details.link.domain)}</span>
    `;
  }
  const tag = knowledgeKind === 'quote' ? 'blockquote' : 'span';
  return `<${tag} class="membrane-title" ${details.text.length > 40 ? 'data-long' : ''} title="${text}">${text}</${tag}>`;
}

export function updateMembraneContent(article, props) {
  if (props.loading) {
    article.dataset.loading = 'true';
    article.setAttribute('aria-busy', 'true');
  } else {
    article.removeAttribute('data-loading');
    article.removeAttribute('aria-busy');
  }
  article.querySelector('.membrane-content').innerHTML =
    membraneLabelView(props.appearance) + membraneContentView(props);
}

export function membraneNodeView(props) {
  const { type, appearance, loading } = props;
  const { shape, layout, accent, material } = appearance;
  return `
    <article class="canvas-card membrane-node" data-card-type="${type}"
      data-layout="${layout}" data-accent="${accent ?? material}"
      data-shape="${shape}" data-material="${material ?? 'none'}"${cardLoadingAttributes(loading)}>
      ${membraneStubView(appearance)}
      <div class="membrane-content">
        ${membraneLabelView(appearance)}
        ${membraneContentView(props)}
      </div>
    </article>
  `;
}
