import { createMap } from './map.js';
import { setupSearch } from './search.js';
import { el, icon } from '../graph-workspace/view.js';

export const orbitalPresentation = {
  id: 'orbital',
  markup(labels) {
    return {
      layers: '<div id="dep-action-label" aria-hidden="true" hidden></div>',
      tools: `<button id="dep-prev" hidden aria-label="Попередній перегляд" title="Попередній перегляд">↶</button>
      <div id="dep-finder">
        <div class="field">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
          <input id="dep-query" type="search" placeholder="${labels.search}" aria-label="${labels.search}" aria-controls="dep-matches" autocomplete="off">
          <kbd>/</kbd>
        </div>
        <div id="dep-matches" hidden></div>
      </div>`,
      controls: `<details id="dep-legend">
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
      </div>`,
    };
  },
  mount({ get, select, remember, interactions, labels, current, previous }) {
    const map = createMap(get, select, remember, interactions);
    const search = setupSearch(get, current, labels.notFound);
    const legend = get('legend');
    get('fit').onclick = map.fit;
    get('plus').onclick = () => map.zoom(1.25);
    get('minus').onclick = () => map.zoom(0.8);
    get('prev').onclick = previous;
    for (const [type, label] of Object.entries(labels.states)) {
      const item = el('span', label);
      item.prepend(icon(type));
      get('states').append(item);
    }
    return {
      ...map,
      show(data, info, camera, mode, { canGoBack }) {
        get('prev').hidden = !canGoBack;
        search.close();
        map.show(data, info, camera, mode);
      },
      clear() {
        search.close();
        map.clear();
      },
      closeTools() {
        legend.open = false;
      },
      handleKeyDown(key, selected) {
        if (key === 'Escape' && legend.open) {
          legend.open = false;
          legend.querySelector('summary').focus();
        } else if (selected && key === '/') search.focus();
        else if (selected && key === '0') map.fit();
        else if (selected && ['+', '=', '-'].includes(key)) map.zoom(key === '-' ? 0.8 : 1.25);
        else return false;
        return true;
      },
    };
  },
};
