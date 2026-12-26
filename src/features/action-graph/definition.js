import { createActionGraph } from '../../domain/action-graph/model.js';
import { projectDependencies } from './projection.js';
import { renderDetails } from './details.js';
import { relationList, kinds, unavailable } from './relations.js';

export const actionGraph = {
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
};

export const actionLabels = {
  nodes: 'Дії',
  dialog: 'Зв’язки дій',
  details: 'Деталі вибраної дії',
  empty: ['Поки немає дій', 'Створіть дію на канвасі або в Upstream.'],
};
