import { icons } from './icons.js';

export const mapMarkup = (labels, { surfaceClass = '', layers = '', tools = '', controls = '' } = {}) => `
    <section id="dep-map" aria-label="${labels.map}">
      <div id="dep-surface" class="${surfaceClass}">
        <canvas aria-hidden="true"></canvas>
        ${layers}
        <div id="dep-nodes" role="group" tabindex="-1" aria-label="${labels.nodes}"></div>
        <button id="dep-port" type="button" aria-label="Додати зв’язок" title="Перетягніть або натисніть, щоб додати зв’язок" hidden>+</button>
      </div>
      <div class="dep-tools">
      <button id="dep-back" aria-label="На канвас" title="На канвас"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span>Канвас</span></button>
      ${tools}
      </div>
      <div id="dep-overlay" role="dialog" aria-label="${labels.dialog}" hidden></div>
      <div id="dep-notice" role="status" hidden><span></span><button id="dep-undo">Скасувати</button><button id="dep-dismiss" aria-label="Закрити">×</button></div>
      <button id="dep-toggle-details" type="button" aria-controls="dep-details" aria-expanded="true"
              aria-label="Сховати деталі" title="Сховати деталі">
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
             stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="1.75" y="3" width="16.5" height="14" rx="2.25"/>
          <path d="M12.5 3v14"/>
          <path class="chevron" d="m6 7.5 2.5 2.5L6 12.5"/>
        </svg>
        <span>Деталі</span>
      </button>
      ${controls}
      <div id="dep-empty" role="status" hidden>
        <h1></h1>
        <p></p>
        <button id="dep-retry" hidden>Повторити</button>
      </div>
    </section>
    <aside id="dep-details" hidden aria-label="${labels.details}"></aside>
`;

export function el(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}
export function icon(type) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', type);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '19');
  svg.setAttribute('height', '19');
  svg.setAttribute('viewBox', '0 0 20 20');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[type]);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute('stroke-linecap', 'round');
  svg.append(path);
  return svg;
}

export function createRows({ model, map, select, get }) {
  const details = get('details');
  const name = (id) => model.nodes.get(id).title;
  function target(id) {
    const btn = el('button');
    for (const event of ['pointerenter', 'focus']) btn.addEventListener(event, () => map.preview(id));
    for (const event of ['pointerleave', 'blur']) btn.addEventListener(event, () => map.preview(null));
    btn.addEventListener('click', () => {
      select(id, 'reveal');
      const destination = details.hidden ? get('nodes') : details.querySelector('h1');
      destination.focus({ preventScroll: true });
    });
    return btn;
  }
  function row(id, caption, type) {
    const n = model.nodes.get(id);
    const btn = target(id);
    btn.className = 'row';
    const text = el('span', n.title);
    if (caption) text.append(el('small', caption));
    btn.append(icon(type || n.state), text);
    return btn;
  }

  return { target, row, name };
}
