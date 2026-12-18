import '/src/styles.css';
import '/src/features/dependencies/styles.css';
import '/src/features/resource-palette/resource-palette.css';
import '/src/features/decomposition-step-picker/decomposition-step-picker.css';
import { mountApp } from '/src/app.js';
import { createActionGraphApi } from '/src/data/action-graph-api.js';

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
  graph: {
    actions: Object.entries(titles).map(([id, title]) => ({
      id,
      title,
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
  if (method === 'GET') {
    if (mock.failRead) throw Error('Offline');
    return structuredClone(mock.graph);
  }
  if (mock.rejectWrite)
    throw Object.assign(Error('Invalid'), { status: 400, payload: { code: mock.rejectWrite } });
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
  actionGraphApi: createActionGraphApi({ request }),
  api: {
    getCanvas: async () => {
      mock.calls.push(['canvas']);
      return {
        id: 'board',
        revision: 1,
        items: [{ id: 'card', kind: 'action', resource_id: 'site', x: 200, y: 200 }],
        connections: [],
      };
    },
  },
  catalogApi: {
    resolve: async (references) => {
      mock.calls.push(['resolve']);
      return { results: references.map((ref) => ({ ...ref, title: titles[ref.resource_id], version: 1 })) };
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
