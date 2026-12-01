import { layoutDecomposition } from '../../canvas/decomposition-layout.js';
import { projectDecomposition } from '../../canvas/decomposition-projection.js';
import { WORKSPACE_VIEW_MODES } from '../../domain/workspace-view.js';

export function buildDecompositionPresentation({
  items,
  connections,
  rootItemId,
}) {
  const projection = projectDecomposition({
    items,
    connections,
    rootItemId,
  });
  if (!projection) return null;

  const layout = layoutDecomposition({
    root: projection.root,
    children: projection.children,
  });

  return Object.freeze({
    mode: WORKSPACE_VIEW_MODES.DECOMPOSITION,
    items: projection.items,
    positions: layout.positions,
    connections: Object.freeze([]),
    relations: projection.relations,
    addStep: layout.addStep,
    rootId: projection.root.id,
    childIds: Object.freeze(projection.children.map(({ id }) => id)),
  });
}
