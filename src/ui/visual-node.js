import { resolveNodeAppearance } from '../canvas/membrane/appearance.js';
import { cardView } from './card.js';

// Only the visual shell is shared. IDs, gestures and placement belong to the host.
export function createVisualNode(id, props, measurements, centered = false) {
  const position = document.createElement('div');
  position.className = 'canvas-card-position';
  position.dataset.cardType = props.type;
  const appearance = measurements && resolveNodeAppearance(props.type, props.knowledgeKind);
  position.innerHTML = cardView({ ...props, appearance });
  if (appearance) {
    position.dataset.lens = appearance.shape;
    measurements.add(id, position, appearance, centered);
  }
  return position;
}
