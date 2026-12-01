import { projectDecomposition } from './decomposition-projection.js';

export function projectSequence({
  items,
  connections,
  rootItemId,
  getResource,
}) {
  const decomposition = projectDecomposition({
    items,
    connections,
    rootItemId,
  });
  if (!decomposition) return null;

  const prepared = decomposition.children.map((item, index) => ({
    item,
    index,
    completed: getResource?.(item)?.completed === true,
  }));
  const currentIndex = prepared.findIndex(({ completed }) => !completed);
  const steps = prepared.map((step) => {
    let state = 'upcoming';
    if (step.completed) state = 'done';
    else if (step.index === currentIndex) state = 'current';
    else if (currentIndex >= 0 && step.index === currentIndex + 1) state = 'next';
    return Object.freeze({
      ...step,
      state,
      number: step.index + 1,
    });
  });

  return Object.freeze({
    mode: 'sequence',
    root: decomposition.root,
    relations: decomposition.relations,
    steps: Object.freeze(steps),
    items: Object.freeze(steps.map(({ item }) => item)),
    currentIndex,
  });
}
