import { createVisualNode, updateVisualNode } from '../ui/visual-node.js';
import { normalizeThoughtKind } from '../domain/thought-kinds.js';

function sameContent(a, b) {
  return a.type === b.type && a.title === b.title && a.loading === b.loading
    && a.knowledgeKind === b.knowledgeKind && a.link?.url === b.link?.url
    && a.link?.title === b.link?.title;
}

// Keep placement, gestures and focus on the stable wrapper, even if a thought changes shape.
export function createCardReconciler({ host, measurements, controls, bind }) {
  const elements = new Map();
  const previous = new Map();

  function reconcile(cards) {
    const mounted = new Set();
    for (const { id, props, centered } of cards) {
      mounted.add(id);
      let element = elements.get(id);
      if (!element) {
        element = createVisualNode(id, props, measurements, centered);
        element.dataset.itemId = id;
        element.style.zIndex = '2';
        bind(element, id);
        host.append(element);
        elements.set(id, element);
      } else {
        const old = previous.get(id);
        if (sameContent(old, props)) continue;
        controls.remove(element);
        element.toggleAttribute('data-resolved', old.loading && !props.loading);
        updateVisualNode(element, id, props, measurements, centered);
      }
      if (props.type === 'thought') element.dataset.knowledgeKind = normalizeThoughtKind(props.knowledgeKind);
      else delete element.dataset.knowledgeKind;
      previous.set(id, props);
    }
    for (const [id, element] of elements) {
      if (mounted.has(id)) continue;
      measurements?.remove(id);
      controls.remove(element);
      element.remove();
      elements.delete(id);
      previous.delete(id);
    }
  }

  return { elements, reconcile };
}
