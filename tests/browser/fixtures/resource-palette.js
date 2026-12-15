import '/src/styles.css';
import '/src/ui/connection-controls.css';
import '/src/ui/card-resize.css';
import '/src/features/resource-palette/resource-palette.css';
import './resource-palette.css';
import { createResourcePalette } from '/src/features/resource-palette/controller.js';

document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') ?? 'dark';

const resources = [
  { kind: 'action', resource_id: 'edit-video', title: 'Змонтувати перше відео', detail: 'Action' },
  { kind: 'action', resource_id: 'record-video', title: 'Записати перше відео', detail: 'Action' },
  { kind: 'thought', resource_id: 'shorter', title: 'Як зробити відео коротшим?', detail: 'Thought' },
  { kind: 'thought', resource_id: 'topic', title: 'На яку тему робити перше відео?', detail: 'Thought' },
  { kind: 'thought', resource_id: 'script', title: 'Як написати простий сценарій для відео?', detail: 'Thought' },
  { kind: 'thought', resource_id: 'draft', title: 'Написати сценарій для дуже короткого відео', detail: 'Thought' },
  ...Array.from({ length: 24 }, (_, index) => ({
    kind: index % 2 ? 'task' : 'action',
    resource_id: `sample-${index}`,
    title: `Sample resource ${index + 1}`,
    detail: index % 2 ? 'Task' : 'Action',
  })),
];

const state = {
  searchMode: 'success',
  creationMode: 'success',
  placementMode: 'success',
  searches: [],
  created: [],
  placed: [],
};
const added = new Set(['action:record-video']);
const pendingSearches = [];
const pendingPlacements = [];

const palette = createResourcePalette({
  host: document.querySelector('#resource-palette'),
  debounceMs: 0,
  catalogApi: {
    async search({ query, kinds, signal }) {
      state.searches.push({ query, kinds });
      if (state.searchMode === 'pending') {
        await new Promise((resolve) => pendingSearches.push(resolve));
      }
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (state.searchMode === 'error') throw new Error('Search is temporarily unavailable.');
      return {
        results: resources.filter((resource) => (
          kinds.includes(resource.kind)
          && resource.title.toLowerCase().includes(query.toLowerCase())
        )),
      };
    },
    async create({ kind, title }) {
      if (state.creationMode === 'error') throw new Error('Could not create this resource.');
      const resource = { kind, title, detail: kind, resource_id: `created-${state.created.length}` };
      state.created.push(resource);
      return { resource };
    },
  },
  getContext: () => ({
    key: 'test-board',
    isAdded: (resource) => added.has(`${resource.kind}:${resource.resource_id}`),
    place: async (resource) => {
      if (state.placementMode === 'pending') {
        await new Promise((resolve) => pendingPlacements.push(resolve));
      }
      state.placed.push(resource);
      added.add(`${resource.kind}:${resource.resource_id}`);
    },
  }),
});
palette.setDisabled(false);

window.paletteFixture = {
  state,
  releaseSearches() {
    state.searchMode = 'success';
    pendingSearches.splice(0).forEach((resolve) => resolve());
  },
  releasePlacements() {
    state.placementMode = 'success';
    pendingPlacements.splice(0).forEach((resolve) => resolve());
  },
};
