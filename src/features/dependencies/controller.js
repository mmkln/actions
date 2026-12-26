import { openDependenciesView } from '../../domain/workspace-view.js';
import { actionGraph, actionLabels } from '../action-graph/definition.js';
import { states } from '../action-graph/details.js';
import { createGraphWorkspace } from '../graph-workspace/controller.js';
import { orbitalPresentation } from '../orbital-map/presentation.js';

export function createDependenciesWorkspace(options) {
  return createGraphWorkspace(options, {
    ...actionGraph,
    presentation: orbitalPresentation,
    toView: openDependenciesView,
    labels: {
      ...actionLabels,
      states,
      map: 'Карта залежностей і декомпозиції',
      search: 'Знайти дію',
      notFound: 'Дій не знайдено',
      legend: [
        ['', 'Склад'], ['sequence', 'Послідовність'], ['blocking', 'Блокування'],
      ],
      help: 'Перетягніть + до іншої дії або на вільне місце. Натисніть лінію для редагування. Подвійний клік наближає гілку. Esc повертає попередній перегляд.',
    },
  });
}
