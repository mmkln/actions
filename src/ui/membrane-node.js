import { cardLoadingAttributes, cardSkeletonView, escapeHtml } from './card-primitives.js';
import { icon } from './icons.js';

export function membraneLabelView(appearance) {
  if (!appearance?.icon && !appearance?.label) return '';
  const { icon: name, label } = appearance;
  return `<small class="membrane-label">${name ? icon(name) : ''}${escapeHtml(label ?? '')}</small>`;
}

export function membraneNodeView({ type, title, appearance, loading, canOpen }) {
  const { shape, material } = appearance;
  return `
    <article class="canvas-card membrane-node" data-card-type="${type}"
      data-shape="${shape}" data-material="${material ?? 'none'}"${cardLoadingAttributes(loading)}>
      <div class="membrane-content">
        ${membraneLabelView(appearance)}
        ${loading ? cardSkeletonView() : `<span class="membrane-title" ${title.length > 40 ? 'data-long' : ''} title="${escapeHtml(title)}">${escapeHtml(title)}</span>`}
      </div>
      ${canOpen ? `<button class="membrane-open" type="button" aria-label="Open action" data-card-open>
        ${icon('chevronRight')}
      </button>` : ''}
    </article>
  `;
}
