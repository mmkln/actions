import { gridAutoSize } from '../canvas/grid.js';

// Rectangular cards have no separate shape renderer. Measure the actual
// heading, paddings and optional link domain after the width changes.
export function sizeRectangularCard(position, size, centered = false) {
  const card = position.querySelector('.canvas-card');
  position.removeAttribute('data-grid-size');
  if (!size) {
    for (const prop of ['--card-width', '--card-height', '--visible-lines']) {
      position.style.removeProperty(prop);
    }
    if (!centered) return;
    size = gridAutoSize({ width: card.offsetWidth, height: card.offsetHeight });
    position.setAttribute('data-grid-size', '');
  }
  position.style.setProperty('--card-width', size.width + 'px');
  position.style.setProperty('--card-height', size.height + 'px');
  const title = card.querySelector('p, .thought-card__text');
  if (!title) return;
  const style = getComputedStyle(card);
  let top = 0;
  for (let el = title; el && el !== card && el !== position; el = el.offsetParent) {
    top += el.offsetTop;
  }
  const domain = card.querySelector('.thought-card__domain');
  const footer = domain ? domain.offsetHeight + (parseFloat(getComputedStyle(domain.parentElement).rowGap) || 0) : 0;
  const space = card.clientHeight - top - parseFloat(style.paddingBottom) - footer;
  const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
  position.style.setProperty('--visible-lines', String(Math.max(1, Math.floor(space / lineHeight))));
}
