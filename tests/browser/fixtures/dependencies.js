import '/src/styles.css';
import '/src/features/graph-workspace/styles.css';
import '/src/features/orbital-map/styles.css';
import '/src/features/requirements/styles.css';
import '/src/features/action-workspace/styles.css';
import '/src/features/resource-palette/resource-palette.css';
import '/src/canvas/membrane/theme.css';
import '/src/canvas/membrane/nodes.css';
import { createGlassRenderer } from '/src/canvas/membrane/glass-renderer.js';
import { mountApp } from '/src/app.js';
import { createActionGraphApi } from '/src/data/action-graph-api.js';
import { createRequirementGraphApi } from '/src/data/requirement-graph-api.js';

document.documentElement.dataset.theme = 'dark';
const titles = {
  site: 'Запустити сайт',
  brief: 'Підготувати бриф',
  design: 'Узгодити дизайн',
  launch: 'Опублікувати сайт',
  content: 'Підготувати контент',
  copy: 'Написати текст',
  shoot: 'Зняти відео',
  edit: 'Змонтувати відео',
  ads: 'Реклама',
  plan: 'Узгодити бюджет',
  test: 'Провести тест',
  lead: 'Зібрати заявки',
  free: 'Ідеї для блогу',
};
const edges = [
  ['site', 'brief'],
  ['site', 'design'],
  ['site', 'launch'],
  ['content', 'copy'],
  ['content', 'shoot'],
  ['content', 'edit'],
  ['ads', 'plan'],
  ['ads', 'test'],
  ['ads', 'lead'],
  ['brief', 'design', 'sequence'],
  ['design', 'launch', 'sequence'],
  ['shoot', 'edit', 'sequence'],
  ['plan', 'test', 'sequence'],
  ['test', 'lead', 'sequence'],
  ['content', 'launch', 'blocking'],
];
const mock = (window.graphFixture = {
  calls: [],
  requirements: {
    achievements: [{ id: 'site', title: 'Запустити сайт' }, { id: 'crm', title: 'Обробка заявок' }],
    requirements: [
      { id: 'form', title: 'Форма приймає заявки', achievement: 'site' },
      { id: 'secure', title: 'З’єднання захищене', achievement: 'site' },
      { id: 'save', title: 'Заявка є в CRM', achievement: 'crm' },
      { id: 'notify', title: 'Менеджер отримує сповіщення', achievement: 'crm' },
      { id: 'export', title: 'Експорт даних', achievement: null },
    ],
    dependencies: [
      { id: 'first', source_id: 'form', target_id: 'save' },
      { id: 'second', source_id: 'save', target_id: 'notify' },
    ],
    gaps: [{ id: 'g', title: 'Не налаштовано інтеграцію', requirement: 'save' }],
  },
  graph: {
    actions: Object.entries(titles).map(([id, title]) => ({
      id,
      title,
      revision: 1,
      completed: id === 'brief',
      status: 'active',
    })),
    relations: edges.map(([source_id, target_id, kind = 'decomposition'], position) => ({
      id: String(position),
      source_id,
      target_id,
      kind,
      position,
    })),
  },
});
async function request(path, { method = 'GET', body } = {}) {
  const data = body && JSON.parse(body);
  mock.calls.push([path, method, data]);
  const requirements = path.startsWith('/sources/majom/requirements/');
  if (method === 'GET') {
    if (mock.failRead) throw Error('Offline');
    return structuredClone(requirements ? mock.requirements : mock.graph);
  }
  if (mock.holdWrites) await new Promise(resolve => { mock.releaseWrite = resolve; });
  if (mock.rejectWrite)
    throw Object.assign(Error('Invalid'), { status: 400, payload: { code: mock.rejectWrite } });
  if (requirements && method === 'POST') {
    const edge = { id: crypto.randomUUID(), ...data };
    mock.requirements.dependencies.push(edge);
    return edge;
  }
  if (requirements && method === 'DELETE') {
    mock.requirements.dependencies = mock.requirements.dependencies.filter((e) => e.id !== path.split('/').at(-2));
    return null;
  }
  if (method === 'PATCH') {
    const relation = mock.graph.relations.find((edge) => edge.id === path.split('/').at(-2));
    return Object.assign(relation, data);
  }
  if (path === '/actions/relations/with-action/') {
    const action = { id: data.request_id, title: data.title, completed: false };
    const pair = [data.existing_action_id, action.id];
    if (data.direction === 'incoming') pair.reverse();
    const [source_id, target_id] = pair;
    const relation = { id: crypto.randomUUID(), source_id, target_id, kind: data.kind, position: 0 };
    mock.graph.actions.push(action);
    mock.graph.relations.push(relation);
    return { action, relation };
  }
  if (method === 'POST') {
    const relation = { ...data, id: crypto.randomUUID(), position: mock.graph.relations.length };
    mock.graph.relations.push(relation);
    return relation;
  }
  if (method === 'DELETE') {
    mock.graph.relations = mock.graph.relations.filter((edge) => edge.id !== path.split('/').at(-2));
    return null;
  }
  throw Error('Unexpected request');
}
mountApp(document.querySelector('#app'), {
  createGlassRenderer: location.search.includes('fallback') ? () => null : createGlassRenderer,
  actionGraphApi: createActionGraphApi({ request }),
  requirementGraphApi: createRequirementGraphApi({ request }),
  api: {
    getCanvas: async () => {
      mock.calls.push(['canvas']);
      return {
        id: 'board',
        revision: 1,
        items: [
          { id: 'card', kind: 'action', resource_id: 'site', x: 200, y: 200 },
          { id: 'ticket', kind: 'requirement', resource_id: 'save', x: 600, y: 200 },
        ],
        connections: [],
      };
    },
  },
  catalogApi: {
    update: async ({ resourceId, completed, version }) => {
      const action = mock.graph.actions.find(a => a.id === resourceId);
      mock.calls.push(['completion', resourceId, completed, version]);
      if (mock.conflict || action.revision !== version) throw Object.assign(Error(), { status: 409 });
      action.completed = completed;
      action.revision++;
      return { resource: { ...action, resource_id: resourceId, kind: 'action', version: action.revision } };
    },
    resolve: async (references) => {
      mock.calls.push(['resolve']);
      return { results: references.map((ref) => ({
        ...ref, title: titles[ref.resource_id] ?? 'Заявка є в CRM', version: 1,
      })) };
    },
  },
  authSession: {
    restore: async () => ({
      status: 'authenticated',
      user: { id: 'graph-test', email: 'graph@example.test' },
    }),
  },
  themeController: {
    subscribe(callback) {
      callback({ mode: 'dark' });
      return () => {};
    },
  },
});
