import { measureNode } from './node-geometry.js';
import { cardView } from '../../ui/card.js';

function measure(content, appearance) {
  return measureNode(appearance, content.offsetWidth, content.offsetHeight);
}

// Read all text sizes before writing wrapper sizes. Only text is observed:
// changing a shell's width must not feed back into its intrinsic text width.
export function createNodeMeasurements(host, invalidate) {
  const entries = new Map();
  const observer = new ResizeObserver((changes) => {
    const changed = changes.map(change => change.target).filter(el => entries.has(el));
    if (changed.length && sync(changed)) invalidate();
  });
  const sizes = new Map();
  function sync(contents = [...entries.keys()]) {
    const changes = contents.map(content => {
      const entry = entries.get(content);
      const old = sizes.get(entry.id);
      if (old && old.textWidth === content.offsetWidth && old.textHeight === content.offsetHeight) return null;
      const shape = measure(content, entry.appearance);
      return { ...entry, shape, textWidth: content.offsetWidth, textHeight: content.offsetHeight };
    }).filter(Boolean);
    for (const { id, element, shape, textWidth, textHeight } of changes) {
      sizes.set(id, { shape, textWidth, textHeight });
      element.style.width = shape.width + 'px';
      element.style.height = shape.height + 'px';
      if (shape.pathData) element.style.clipPath = 'path("' + shape.pathData + '")';
    }
    return changes.length;
  }
  return {
    add(id, position, appearance) {
      const element = position.querySelector('.membrane-node');
      const content = element.querySelector('.membrane-content');
      entries.set(content, { id, element, appearance });
      observer.observe(content);
    },
    sync,
    get: id => sizes.get(id)?.shape,
    clear() {
      observer.disconnect();
      entries.clear();
      sizes.clear();
    },
    candidate(resource, appearance) {
      const holder = document.createElement('div');
      holder.className = 'canvas-card-position';
      holder.dataset.lens = appearance.shape;
      holder.style.visibility = 'hidden';
      holder.innerHTML = cardView({
        type: resource.kind, title: resource.title, knowledgeKind: resource.knowledge_kind,
        link: resource.link, appearance, controls: false,
      });
      host.append(holder);
      const shape = measure(holder.querySelector('.membrane-content'), appearance);
      holder.remove();
      return shape;
    },
  };
}
