import { icons } from './renderer.js';

export const mapMarkup = (labels, cards = false) => `
    <section id="dep-map" aria-label="${labels.map}">
      <div id="dep-surface" ${cards ? 'class="canvas-dot-grid"' : ''}>
        <canvas aria-hidden="true"></canvas>
        ${cards ? '<canvas id="dep-glass" class="glass-canvas" aria-hidden="true"></canvas>' : ''}
        <div id="dep-nodes" role="group" tabindex="-1" aria-label="${labels.nodes}"></div>
        <button id="dep-port" type="button" aria-label="Додати зв’язок" title="Перетягніть або натисніть, щоб додати зв’язок" hidden>+</button>
        ${labels.search ? '<div id="dep-action-label" aria-hidden="true" hidden></div>' : ''}
      </div>
      <div class="dep-tools">
      <button id="dep-back" aria-label="На канвас" title="На канвас"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span>Канвас</span></button>
      ${labels.search ? `<button id="dep-prev" hidden aria-label="Попередній перегляд" title="Попередній перегляд">↶</button>
      <div id="dep-finder">
        <div class="field">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
          <input id="dep-query" type="search" placeholder="${labels.search}" aria-label="${labels.search}" aria-controls="dep-matches" autocomplete="off">
          <kbd>/</kbd>
        </div>
        <div id="dep-matches" hidden></div>
      </div>` : ''}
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
      ${labels.legend ? `<details id="dep-legend">
        <summary aria-label="Умовні позначення" title="Умовні позначення">?</summary>
        <div>
          ${labels.legend.map(([kind, label]) => `<span><i class="${kind}"></i>${label}</span>`).join('')}
          <div id="dep-states"></div>
          <p>${labels.help}</p>
        </div>
      </details>
      <canvas id="dep-overview" hidden aria-hidden="true" title="Перетягнути область перегляду"></canvas>
      <div id="dep-zoom">
        <button id="dep-fit" title="Вписати всю карту" aria-label="Уся карта">
          <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" fill="none" stroke-width="1.5" aria-hidden="true"><path d="M1 6V1h5m4 0h5v5m0 4v5h-5m-4 0H1v-5"/></svg>
          <span>Уся карта</span>
        </button>
        <button id="dep-minus" aria-label="Зменшити масштаб">−</button>
        <output id="dep-scale" aria-label="Масштаб">100%</output>
        <button id="dep-plus" aria-label="Збільшити масштаб">+</button>
      </div>` : ''}
      <div id="dep-empty" role="status" hidden>
        <h1></h1>
        <p></p>
        <button id="dep-retry" hidden>Повторити</button>
      </div>
    </section>
    <aside id="dep-details" hidden aria-label="${labels.details}"></aside>
`;

export const states = {
  ready: 'Доступно зараз',
  locked: 'Заблоковано',
  done: 'Завершено',
  group: 'Є незавершені складові',
  closed: 'Батьківська дія завершена',
};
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
