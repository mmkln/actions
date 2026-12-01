import { layoutSequence } from '../../canvas/sequence-layout.js';
import { projectSequence } from '../../canvas/sequence-projection.js';
import { WORKSPACE_VIEW_MODES } from '../../domain/workspace-view.js';

export function buildSequencePresentation({
  items,
  connections,
  rootItemId,
  getResource,
}) {
  const projection = projectSequence({
    items,
    connections,
    rootItemId,
    getResource,
  });
  if (!projection) return null;

  const layout = layoutSequence(projection);
  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.SEQUENCE,
    items: projection.items,
    positions: layout.positions,
    sizes: layout.sizes,
    connections: Object.freeze([]),
    relations: projection.relations,
    steps: projection.steps,
    stepById: new Map(
      projection.steps.map((step) => [step.item.id, step]),
    ),
    addStep: layout.addStep,
    context: layout.context,
    bounds: layout.bounds,
    root: projection.root,
    rootId: projection.root.id,
    childIds: Object.freeze(projection.steps.map(({ item }) => item.id)),
  });
}
