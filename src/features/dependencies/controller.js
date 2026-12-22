import { createActionGraph } from '../../domain/action-graph/model.js';
import { projectDependencies } from './projection.js';
import { createOrbitalWorkspace } from './orbital-workspace.js';
import { renderDetails } from './details.js';
import { states } from './view.js';
import { relationList } from './relation-menu.js';
import { kinds, unavailable } from './relations.js';

export function createDependenciesWorkspace(options) {
  return createOrbitalWorkspace(options, {
    selectionKey: 'actionId',
    project: (payload) => projectDependencies(createActionGraph(payload)),
    revealPair: true,
    relations: {
      kinds, unavailable, defaultKind: 'sequence', allowCreate: true, allowEdit: true,
      picker: 'Знайти або створити дію', chooseOther: 'Обрати іншу дію',
    },
    renderPanel(details, model, info, rows, open) {
      const editor = relationList(info.node, rows.name, open, model.unlinked.length);
      renderDetails(details, model, info, rows, editor);
    },
    labels: {
      states,
      map: 'Карта залежностей і декомпозиції',
      nodes: 'Дії',
      search: 'Знайти дію',
      notFound: 'Дій не знайдено',
      dialog: 'Зв’язки дій',
      details: 'Деталі вибраної дії',
      empty: ['Поки немає дій', 'Створіть дію на канвасі або в Upstream.'],
      legend: [
        ['', 'Склад'], ['sequence', 'Послідовність'], ['blocking', 'Блокування'],
      ],
      help: 'Перетягніть + до іншої дії або на вільне місце. Натисніть лінію для редагування. Подвійний клік наближає гілку. Esc повертає попередній перегляд.',
    },
  });
}
