import { resolveNodeAppearance } from '../canvas/membrane/appearance.js';
import { cardView } from './card.js';
import { updateMembraneContent } from './membrane-node.js';

// Only the visual shell is shared. IDs, gestures and placement belong to the host.
export function createVisualNode(id, props, measurements, centered = false) {
  const position = document.createElement('div');
  position.className = 'canvas-card-position';
  updateVisualNode(position, id, props, measurements, centered);
  return position;
}

export function updateVisualNode(position, id, props, measurements, centered) {
  const appearance = measurements && resolveNodeAppearance(props.type, props.knowledgeKind);
  if (position.dataset.lens && appearance && measurements.get(id)?.appearance === appearance) {
    updateMembraneContent(position.querySelector('.membrane-node'), { ...props, appearance });
    return;
  }
  if (position.dataset.lens) {
    measurements.remove(id);
    delete position.dataset.lens;
  }
  position.dataset.cardType = props.type;
  position.innerHTML = cardView({ ...props, appearance });
  if (appearance) {
    position.dataset.lens = appearance.shape;
    measurements.add(id, position, appearance, centered);
  }
}
