import '/src/styles.css';
import '/src/ui/connection-controls.css';
import '/src/ui/card-resize.css';
import '/src/features/resource-palette/resource-palette.css';
import '/src/features/decomposition-step-picker/decomposition-step-picker.css';
import { mountApp } from '/src/app.js';

document.documentElement.dataset.theme = 'dark';
const cameraKey = 'actions:canvas-camera:v1:navigation-test';
if (!localStorage.getItem(cameraKey)) {
  localStorage.setItem(cameraKey, JSON.stringify({ x: 0, y: 0, scale: 0.8 }));
}
localStorage.setItem('actions:minimap-collapsed', 'false');

const items = [
  { id: 'a', kind: 'action', resource_id: 'resource-a', x: 180, y: 220 },
  { id: 'b', kind: 'thought', resource_id: 'resource-b', x: 600, y: 220 },
];
const layoutWrites = [];
mountApp(document.querySelector('#app'), {
  api: {
    getCanvas: async () => ({
      id: 'navigation-board', revision: 1, items: structuredClone(items),
      connections: [{ id: 'edge', source_item_id: 'a', target_item_id: 'b', kind: 'related' }],
    }),
    updateLayout: async (payload) => {
      layoutWrites.push(payload);
      return { revision: layoutWrites.length + 1 };
    },
  },
  catalogApi: {
    resolve: async (references) => ({
      results: references.map((reference) => ({
        ...reference, title: reference.kind === 'action' ? 'Test action' : 'Test thought', version: 1,
      })),
    }),
    search: async () => ({ results: [], unavailable_sources: [] }),
  },
  upstreamApi: { list: async () => ({ results: [] }) },
  authSession: {
    restore: async () => ({
      status: 'authenticated', user: { id: 'navigation-test', email: 'navigation@example.test' },
    }),
  },
  themeController: { subscribe(callback) { callback({ mode: 'dark' }); return () => {}; } },
});

// Test-only observation of the real app DOM and mock persistence, not a second renderer.
window.canvasFixture = {
  layoutWrites,
  snapshot() {
    const world = document.querySelector('[data-canvas-world]');
    const matrix = new DOMMatrix(getComputedStyle(world).transform);
    const geometry = document.querySelector('[data-geometry-canvas]');
    const geometryMatrix = geometry.getContext('2d').getTransform();
    return {
      camera: { x: matrix.e, y: matrix.f, scale: matrix.a },
      savedCamera: JSON.parse(localStorage.getItem(cameraKey)),
      geometry: { x: geometryMatrix.e, y: geometryMatrix.f, scale: geometryMatrix.a },
      geometryImage: geometry.toDataURL(),
      minimapImage: document.querySelector('[data-canvas-minimap]').toDataURL(),
      gridX: document.querySelector('[data-canvas-viewport]').style.getPropertyValue('--canvas-grid-x'),
      cards: [...document.querySelectorAll('.canvas-card-position')].map((card) => ({
        id: card.dataset.itemId, transform: card.style.transform,
      })),
    };
  },
};
