import '/src/styles.css';
import '/src/ui/connection-controls.css';
import '/src/ui/card-resize.css';
import '/src/features/canvas-creation/styles.css';
import '/src/features/resource-palette/resource-palette.css';
import '/src/features/decomposition-step-picker/decomposition-step-picker.css';
import '/src/features/vector-navigator/styles.css';
import '/src/canvas/membrane/theme.css';
import '/src/canvas/membrane/nodes.css';
import { createGlassRenderer } from '/src/canvas/membrane/glass-renderer.js';
import { createBoardWithVectorNavigator } from '/src/features/vector-navigator/board-adapter.js';

import { mountApp } from '/src/app.js';
import { createThemeController } from '/src/data/theme-controller.js';
import { isThoughtKind } from '/src/domain/thought-kinds.js';

const params = new URLSearchParams(location.search);
const showcase = params.has('thoughts');
const scale = Number(params.get('scale')) || (showcase ? .75 : .47);
localStorage.setItem('actions:canvas-camera:v1:navigation-test', JSON.stringify({ x: 90, y: 120, scale }));
sessionStorage.setItem('actions:theme:v1', 'dark');

const linking = params.has('links');
const shared = params.has('shared');
const resizing = params.get('resize');
const nodes = shared ? [
  ['question', 50, 250, 'З чого почати?'],
  ['hypothesis', 790, 20, 'Перші секунди вирішують'],
  ['action', 790, 250, 'мій голос'],
  ['observation', 790, 480, 'Глядачі пропускають вступ'],
] : resizing ? [
  [resizing, 100, 110, 'Якщо показати результат одразу, глядачі швидше зрозуміють, чим корисне відео, і частіше додивлятимуться його до кінця.'],
  ['question', 1100, 170, 'З чого почати відео?'],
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
const edges = shared ? [[0, 2]] : resizing ? [[0, 1]] : linking ? [[0, 1], [0, 2]] : showcase
  ? [[0,1],[1,2],[0,3],[1,4],[2,5],[3,6],[4,6],[5,6],[6,7],[7,8],[8,9],[9,10]]
  : [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[3,8],
    [0,9],[9,10],[10,11],[11,12],[12,13],[13,14],[14,15],
    [15,16],[16,17],[14,17]];
const items = nodes.map(([kind, x, y], i) => ({
  id: 'item-' + i, resource_id: String(i), x, y, vector_item_id: linking ? null : 'u',
  kind: isThoughtKind(kind) ? 'thought' : kind,
}));
if (!linking) items.push(
  { id: 'u', kind: 'vector', resource_id: showcase ? 'Контент' : 'Upwork', x: 0, y: 0 },
  { id: 'd', kind: 'vector', resource_id: 'Розвиток', x: 0, y: -1100 },
);
const connections = edges.map(([a, b], i) => ({
  id: 'wire-' + i, source_item_id: 'item-' + a, target_item_id: 'item-' + b, kind: 'related',
}));

const layoutWrites = [];
if (resizing) Object.assign(items[0], JSON.parse(sessionStorage.getItem('saved-size') ?? '{}'));
const writes = { creates: [], placements: [], layouts: layoutWrites };
window.creationWrites = writes;
window.linkWrites = [];
const sharedTargets = new Set(['1', 'off-board']);
let thoughtVersion = 9;
mountApp(document.querySelector('#app'), {
  api: {
    addItem: async item => {
      writes.placements.push(item);
      if (shared && item.kind === 'thought' && item.source_item_id) {
        return { revision: 3, item: { ...item, id: 'new' }, connect_separately: true };
      }
      if (location.search === '?retry' && writes.placements.length === 1) throw new Error('Try again');
      return {
        revision: 3, item: { ...item, id: 'new' },
        connection: item.source_item_id && {
          id: 'wire-new', source_item_id: item.source_item_id, target_item_id: 'new', kind: 'related',
        },
      };
    },
    async setConnection({ sourceItemId, targetItemId, connected, baseRevision, sourceVersion }) {
      window.linkWrites.push({ sourceItemId, targetItemId, connected, baseRevision, sourceVersion });
      await window.holdLinks;
      if (params.has('rejectLinks')) throw new Error('Links failed');
      const remote = shared && sourceVersion != null;
      if (remote) {
        const target = targetItemId === 'new' ? 'created' : targetItemId.slice(5);
        if (connected) sharedTargets.add(target);
        else sharedTargets.delete(target);
        thoughtVersion++;
      }
      return {
        revision: remote ? baseRevision : baseRevision + 1,
        origin: remote ? 'flying-thoughts' : 'actions',
        source_version: remote ? thoughtVersion : null,
        connection: connected ? {
          id: sourceItemId + '-' + targetItemId, source_item_id: sourceItemId,
          target_item_id: targetItemId, kind: 'related', spacing: 'normal',
        } : null,
      };
    },
    getCanvas: async () => ({
      id: 'navigation-board', revision: 1, items: structuredClone(items),
      connections,
    }),
    updateLayout: async (payload) => {
      layoutWrites.push(payload);
      if (resizing) {
        const change = payload.changes[0];
        if ('width' in change) {
          sessionStorage.setItem('saved-size', JSON.stringify({ width: change.width, height: change.height }));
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
        ...reference,
        title: reference.resource_id === 'created'
          ? writes.creates.at(-1).title : nodes[reference.resource_id]?.[3] ?? reference.resource_id,
        knowledge_kind: reference.kind === 'thought'
          ? nodes[reference.resource_id]?.[0] ?? writes.creates.at(-1)?.knowledgeKind : null,
        ...(shared && reference.resource_id === '0' && {
          version: thoughtVersion,
          connections: [...sharedTargets].map(id => ({
            id: 'shared-' + id, target_id: id, kind: 'related', spacing: 'normal',
          })),
        }),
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
  upstreamApi: { list: async () => ({ results: [] }) },
  authSession: {
    restore: async () => ({
      status: 'authenticated', user: { id: 'navigation-test', email: 'navigation@example.test' },
    }),
  },
  themeController: createThemeController({ storage: sessionStorage }),
  createBoard: createBoardWithVectorNavigator,
  createGlassRenderer: params.has('fallback') ? () => null : createGlassRenderer,
});
window.layoutWrites = layoutWrites;
