import { cardLoadingAttributes, cardSkeletonView, escapeHtml } from './card-primitives.js';
import { icon } from './icons.js';
import { thoughtCardContent } from './thought-card-presentation.js';

export function membraneLabelView(appearance) {
  if (!appearance?.icon && !appearance?.label) return '';
  const { icon: name, iconLabel, label } = appearance;
  const image = name ? `<span role="img" aria-label="${escapeHtml(iconLabel)}">${icon(name)}</span>` : '';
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

export function membraneNodeView(props) {
  const { type, appearance, loading, canOpen } = props;
  const { shape, layout, accent, material } = appearance;
  return `
    <article class="canvas-card membrane-node" data-card-type="${type}"
      data-layout="${layout}" data-accent="${accent ?? material}"
      data-shape="${shape}" data-material="${material ?? 'none'}"${cardLoadingAttributes(loading)}>
      <div class="membrane-content">
        ${membraneLabelView(appearance)}
        ${membraneContentView(props)}
      </div>
      ${canOpen ? `<button class="membrane-open" type="button" aria-label="Open action" data-card-open>
        ${icon('chevronRight')}
      </button>` : ''}
    </article>
  `;
}
