import '/src/styles.css';
import '/src/ui/connection-controls.css';
import '/src/ui/card-resize.css';
import '/src/features/resource-palette/resource-palette.css';
import '/src/features/decomposition-step-picker/decomposition-step-picker.css';
import '/src/features/context-navigator/styles.css';
import { mountApp } from '/src/app.js';
import { createBoardWithContextNavigator } from '/src/features/context-navigator/board-adapter.js';

const query = new URLSearchParams(location.search);
document.documentElement.dataset.theme = query.get('theme') ?? 'dark';
const names = ['Automation', 'Content & communication', 'Health', 'Learning', 'Product', 'Upwork', 'Voice', 'Writing'];
const items = names.flatMap((title, index) => [
  { id: `v${index}`, kind: 'context', resource_id: `context-${index}`, x: 100 + index * 700, y: 100 },
  { id: `a${index}`, kind: 'action', resource_id: `action-${index}`, context_item_id: `v${index}`, x: 180 + index * 700, y: 220 },
]);
items.push({ id: 'empty', kind: 'context', resource_id: 'empty-context', x: -800, y: -400 });
const writes = [];
const cameraKey = 'actions:canvas-camera:v1:context-test';
let board;
mountApp(document.querySelector('#app'), {
  ...(query.has('without') ? {} : { createBoard(options, ports) {
    board = createBoardWithContextNavigator(options, ports);
    return board;
  } }),
  api: {
    getCanvas: async () => ({ id: 'context-board', revision: 1, items: structuredClone(items), connections: [] }),
    updateLayout: async (change) => { writes.push(change); return { revision: writes.length + 1 }; },
  },
  catalogApi: {
    resolve: async (references) => ({ results: references.map((reference) => ({
      ...reference, version: 1,
      title: reference.kind === 'context'
        ? names[Number(reference.resource_id.split('-')[1])] ?? 'Empty context'
        : `Work on ${names[Number(reference.resource_id.split('-')[1])]}`,
    })) }),
    search: async () => ({ results: [], unavailable_sources: [] }),
  },
  upstreamApi: { list: async () => ({ results: [] }) },
  authSession: {
    restore: async () => ({ status: 'authenticated', user: { id: 'context-test', email: 'context@example.test' } }),
    signOut: async () => {},
  },
  themeController: { subscribe(callback) { callback({ mode: 'dark' }); return () => {}; } },
});
window.contextFixture = {
  writes,
  deactivate: () => board.deactivate(),
  snapshot() {
    const matrix = new DOMMatrix(getComputedStyle(document.querySelector('[data-canvas-world]')).transform);
    return {
      camera: { x: matrix.e, y: matrix.f, scale: matrix.a },
      saved: JSON.parse(localStorage.getItem(cameraKey)),
      cards: [...document.querySelectorAll('.canvas-card-position')].map((card) => ({ id: card.dataset.itemId, transform: card.style.transform })),
    };
  },
};
