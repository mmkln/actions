import { openRequirementsView } from '../../domain/workspace-view.js';
import { orbitalPresentation } from '../orbital-map/presentation.js';
import { createGraphWorkspace } from '../graph-workspace/controller.js';
import { ice } from '../orbital-map/renderer.js';
import { projectRequirements } from './projection.js';
import { renderRequirementDetails } from './details.js';

export function createRequirementsWorkspace(options) {
  return createGraphWorkspace(options, {
    presentation: orbitalPresentation,
    toView: openRequirementsView,
    selectionKey: 'requirementId',
    project: (data) => ({ ...projectRequirements(data), accent: ice }),
    renderPanel: renderRequirementDetails,
    relations: {
      defaultKind: 'prerequisite',
      kinds: [['prerequisite', 'Додати залежність', 'arrow']],
      explanation: 'Перша вимога потрібна для виконання другої.',
      picker: 'Знайти іншу вимогу',
      chooseOther: 'Обрати іншу вимогу',
      empty: 'Інших вимог не знайдено',
      unavailable(model, from, to) {
        if (model.nodes.get(from).outgoing.some((edge) => edge.to === to))
          return 'Така залежність вже існує.';
        if (model.wouldCycle(from, to)) return 'Цей зв’язок створить цикл залежностей.';
      },
    },
    labels: {
      map: 'Карта залежностей вимог',
      nodes: 'Вимоги та досягнення',
      search: 'Знайти вимогу',
      notFound: 'Нічого не знайдено',
      dialog: 'Залежність вимог',
      details: 'Деталі вибраного елемента',
      empty: ['Поки немає вимог', 'Створіть першу вимогу на канвасі.'],
      states: { requirement: 'Вимога', achievement: 'Досягнення' },
      legend: [['', 'Належить до досягнення'], ['sequence', 'Передумова → залежна вимога']],
      help: 'Перетягніть + від передумови до залежної вимоги або натисніть + для пошуку. Натисніть стрілку, щоб від’єднати вимоги. Бурштиновий підпис показує кількість прогалин.',
    },
  });
}
