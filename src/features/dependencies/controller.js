import { createActionGraph } from '../../domain/action-graph/model.js';
import { projectDependencies } from './projection.js';
import { createGraphWorkspace } from './graph-workspace.js';
import { renderDetails } from './details.js';
import { createCardMap } from './card-map.js';
import { relationList } from './relation-menu.js';
import { kinds, unavailable } from './relations.js';

export function createDependenciesWorkspace(options) {
  return createGraphWorkspace(options, {
    cards: true,
    createMap: (...args) => createCardMap(...args, options),
    selectionKey: 'actionId',
    project: (payload) => projectDependencies(createActionGraph(payload)),
    revealPair: true,
    relations: {
      kinds, unavailable, defaultKind: 'sequence', allowCreate: true, allowEdit: true,
      picker: 'Знайти або створити дію', chooseOther: 'Обрати іншу дію',
    },
    renderPanel(details, model, info, rows, open, toggleCompletion) {
      const editor = relationList(info.node, rows.name, open, model.unlinked.length, toggleCompletion);
      renderDetails(details, model, info, rows, editor);
    },
    labels: {
      map: 'Карта залежностей і декомпозиції',
      nodes: 'Дії',
      dialog: 'Зв’язки дій',
      details: 'Деталі вибраної дії',
      empty: ['Поки немає дій', 'Створіть дію на канвасі або в Upstream.'],
    },
  });
}
