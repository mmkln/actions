export const messages = {
  stale_request: 'Дію вже створено. Оновіть карту, щоб перевірити зв’язок.',
  dependency_cycle: 'Цей зв’язок створить цикл залежностей.',
  duplicate_dependency: 'Така залежність між вимогами вже існує.',
  self_dependency: 'Вимога не може залежати від себе.',
  different_parents:
    'Послідовність можлива лише між складовими однієї дії або між двома кореневими діями. Перевірте наявну послідовність.',
  multiple_parents: 'Дія вже входить до складу іншої дії.',
  duplicate_relation: 'Між цими діями вже є зв’язок у цьому напрямі.',
  multiple_successors: 'У цієї дії вже є наступна дія.',
  multiple_predecessors: 'У цієї дії вже є попередня дія.',
};

export function relationError(error) {
  return (
    messages[error.payload?.code] ??
    error.payload?.detail ??
    'Не вдалося змінити зв’язок. Перевірте з’єднання і оновіть карту.'
  );
}

// The inverse describes a connection, never a delete-action operation.
export async function writeRelation(api, { operation, edge, values }) {
  const original = edge && {
    sourceId: edge.from,
    targetId: edge.to,
    kind: edge.type,
    position: edge.position,
  };
  if (operation === 'remove') {
    await api.deleteRelation(edge.id);
    return { operation: 'add', values: original };
  }
  if (operation === 'edit') {
    await api.updateRelation(edge.id, values);
    return { operation: 'edit', edge, values: original };
  }
  const created =
    operation === 'linked'
      ? (await api.createLinkedAction(values)).relation
      : await api.createRelation(values);
  return { operation: 'remove', edge: { id: created.id, from: created.source_id, to: created.target_id } };
}
