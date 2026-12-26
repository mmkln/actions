import '/src/styles.css';
import '/src/ui/connection-controls.css';
import '/src/ui/card-resize.css';
import '/src/features/canvas-creation/styles.css';
import '/src/features/resource-palette/resource-palette.css';
import '/src/features/context-navigator/styles.css';
import '/src/features/graph-workspace/styles.css';
import '/src/features/orbital-map/styles.css';
import '/src/features/requirements/styles.css';
import '/src/features/action-workspace/styles.css';
import '/src/canvas/membrane/theme.css';
import '/src/canvas/membrane/nodes.css';
import { createGlassRenderer } from '/src/canvas/membrane/glass-renderer.js';
import { createBoardWithContextNavigator } from '/src/features/context-navigator/board-adapter.js';

import { mountApp } from '/src/app.js';
import { createThemeController } from '/src/data/theme-controller.js';
import { isThoughtKind } from '/src/domain/thought-kinds.js';

const params = new URLSearchParams(location.search);
if (params.has('free')) localStorage.setItem('actions:canvas-grid:navigation-test', JSON.stringify({ snap: false }));
const showcase = params.has('thoughts');
const scale = Number(params.get('scale')) || (showcase ? .75 : .47);
localStorage.setItem('actions:canvas-camera:v1:navigation-test', JSON.stringify({ x: 90, y: 120, scale }));
sessionStorage.setItem('actions:theme:v1', 'dark');

const linking = params.has('links');
const ticket = params.has('ticket');
const resizing = params.get('resize');
const nodes = resizing ? [
  [resizing, 100, 110, 'Якщо показати результат одразу, глядачі швидше зрозуміють, чим корисне відео, і частіше додивлятимуться його до кінця.'],
  ['question', 1100, 170, 'З чого почати відео?'],
] : ticket ? [
  ['hypothesis', 10, 70, 'Результат на старті втримає увагу'],
  ['decision', 10, 340, 'Починати з результату'],
  ['requirement', 472, 212, 'Результат видно в перші 3 секунди'],
  ['action', 944, 209, 'Записати нове відео'],
] : linking ? [
  ['action', 50, 250, 'відео на ютуб'],
  ['action', 790, 20, 'Копірайтинг сторітелінг'],
  ['action', 790, 250, 'мій голос'],
  ['action', 790, 480, 'монтаж відео'],
] : showcase ? [
  ['thought', 47, 118, 'Зняти серію про автоматизацію'],
  ['question', 47, 391, 'З чого почати відео?'],
  ['observation', 47, 650, 'Глядачі пропускають вступ'],
  ['link', 410, 145, 'Аналітика каналу', { url: 'https://studio.youtube.com/analytics' }],
  ['excerpt', 410, 397, 'Перші секунди вирішують, чи залишиться глядач'],
  ['quote', 410, 670, '«Покажи одразу, як це працює»'],
  ['hypothesis', 835, 230, 'Результат на старті втримає увагу'],
  ['research_result', 835, 565, 'Утримання зросло з 42% до 68%'],
  ['conclusion', 1310, 120, 'Демонстрація працює краще за вступ'],
  ['decision', 1322, 407, 'Починати з результату'],
  ['action', 1345, 687, 'Записати нове відео'],
] : [
  ['action', 20, 501, 'Бідитися на Upwork'],
  ['question', 274, 217, 'На які проєкти бідитися?'],
  ['hypothesis', 570, 187, 'Бідитися на будь-які джоби, які отримаю'],
  ['question', 1034, 222, 'А бідинг не перетвориться на ще одну роботу без зростання погодинного доходу?'],
  ['hypothesis', 1380, 187, 'Може й перетворитися'],
  ['question', 1780, 217, 'А що в цьому поганого?'],
  ['hypothesis', 2056, 163, 'Ще одна робота не приведе до 20к за тієї ж ставки'],
  ['question', 2120, 459, 'Як мені вийти на 20к на автоматизації? Там є така можливість?'],
  ['hypothesis', 978, 483, 'А як вирости, якщо не пробувати? Треба пробувати.'],
  ['question', 253, 794, 'Навіщо бідитися на Upwork?'],
  ['motive', 510, 764, 'Щоб отримати клієнта з автоматизації'],
  ['question', 900, 794, 'Якого клієнта?'],
  ['motive', 1125, 764, 'Будь-якого, який заплатить'],
  ['question', 1502, 663, 'Заплатить скільки?'],
  ['motive', 1725, 633, 'Від $200'],
  ['question', 1509, 987, 'За який час?'],
  ['motive', 1725, 957, 'До 4 днів'],
  ['question', 2140, 825, 'Брати проєкти за $200 на 3–4 дні?'],
];
const edges = resizing ? [[0, 1]] : ticket ? [[0, 2], [1, 2], [2, 3]] : linking ? [[0, 1], [0, 2]] : showcase
  ? [[0,1],[1,2],[0,3],[1,4],[2,5],[3,6],[4,6],[5,6],[6,7],[7,8],[8,9],[9,10]]
  : [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[3,8],
    [0,9],[9,10],[10,11],[11,12],[12,13],[13,14],[14,15],
    [15,16],[16,17],[14,17]];
const items = nodes.map(([kind, x, y], i) => ({
  id: 'item-' + i, resource_id: String(i), x, y, context_item_id: linking ? null : 'u',
  kind: isThoughtKind(kind) ? 'thought' : kind,
}));
if (!linking) items.push(
  { id: 'u', kind: 'context', resource_id: showcase || ticket ? 'Контент' : 'Upwork', x: 0, y: 0 },
  { id: 'd', kind: 'context', resource_id: 'Розвиток', x: 0, y: -1100 },
);
const connections = edges.map(([a, b], i) => ({
  id: 'wire-' + i, source_item_id: 'item-' + a, target_item_id: 'item-' + b, kind: 'related',
}));

const layoutWrites = [];
if (resizing) Object.assign(items[0], JSON.parse(sessionStorage.getItem('saved-size') ?? '{}'));
const writes = { creates: [], placements: [], layouts: layoutWrites };
window.creationWrites = writes;
window.linkWrites = [];
mountApp(document.querySelector('#app'), {
  requirementGraphApi: {
    getGraph: async () => ({
      achievements: [], dependencies: [], gaps: [],
      requirements: [{ id: '2', title: nodes[2][3], achievement: null }],
    }),
  },
  api: {
    addItem: async item => {
      writes.placements.push(item);
      if (location.search === '?retry' && writes.placements.length === 1) throw new Error('Try again');
      return {
        revision: 3, item: { ...item, id: 'new' },
        connection: item.source_item_id && {
          id: 'wire-new', source_item_id: item.source_item_id, target_item_id: 'new', kind: 'related',
        },
      };
    },
    async replaceConnections({ sourceItemId, targetItemIds, baseRevision }) {
      window.linkWrites.push({ sourceItemId, targetItemIds, baseRevision });
      await window.holdLinks;
      if (params.has('rejectLinks')) throw new Error('Links failed');
      return {
        revision: baseRevision + 1,
        connections: targetItemIds.map(id => ({
          id: sourceItemId + '-' + id, source_item_id: sourceItemId, target_item_id: id, kind: 'related',
        })),
      };
    },
    getCanvas: async () => ({
      id: 'navigation-board', revision: 1, items: structuredClone(items),
      connections, ...window.layoutSnapshot?.(structuredClone(items)),
    }),
    updateLayout: async (payload) => {
      layoutWrites.push(payload);
      if (window.saveLayout) return window.saveLayout(payload);
      if (resizing) {
        const change = payload.changes.find(({ itemId }) => itemId === 'item-0');
        if (change) {
          const { itemId, positionAnchor, ...patch } = change;
          Object.assign(items[0], patch);
          if (positionAnchor) items[0].position_anchor = positionAnchor;
          sessionStorage.setItem('saved-size', JSON.stringify(items[0]));
        }
      }
      return { revision: layoutWrites.length + 1 };
    },
  },
  catalogApi: {
    create: async input => {
      writes.creates.push(input);
      return { resource: {
        kind: input.kind, title: input.title, knowledge_kind: input.knowledgeKind, resource_id: 'created',
      } };
    },
    resolve: async (references) => ({
      results: references.map((reference) => ({
        ...reference, title: nodes[reference.resource_id]?.[3] ?? reference.resource_id,
        knowledge_kind: reference.kind === 'thought' ? nodes[reference.resource_id][0] : null,
        link: nodes[reference.resource_id]?.[4],
      })),
    }),
    search: async () => ({
      results: location.search === '?existing'
        ? [{ kind: 'action', title: 'From catalog', resource_id: 'existing' }] : [],
      unavailable_sources: [],
    }),
    update: async ({ kind, resourceId, title, knowledgeKind }) => ({
      resource: {
        kind, resource_id: resourceId, title: title ?? nodes[resourceId][3],
        knowledge_kind: knowledgeKind ?? (kind === 'thought' ? nodes[resourceId][0] : null),
      },
    }),
  },
  actionGraphApi: { getGraph: async () => ({
    actions: nodes.flatMap(([kind, , , title], index) =>
      kind === 'action' ? [{ id: String(index), title, revision: 1 }] : []),
    relations: [],
  }) },
  upstreamApi: { list: async () => ({ results: [] }) },
  authSession: {
    restore: async () => ({
      status: 'authenticated', user: { id: 'navigation-test', email: 'navigation@example.test' },
    }),
  },
  themeController: createThemeController({ storage: sessionStorage }),
  createBoard: createBoardWithContextNavigator,
  createGlassRenderer: params.has('fallback') ? () => null : createGlassRenderer,
});
window.layoutWrites = layoutWrites;
