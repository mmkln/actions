import { buildNodeGeometry, contentBounds, getNodeAnchor, measureNode } from './node-geometry.js';
import { cardView } from '../../ui/card.js';
import { gridAutoSize } from '../grid.js';

function measure(content, appearance, centered) {
  return measureNode(appearance, content.offsetWidth, content.offsetHeight, centered);
}

function applyShape(element, shape) {
  element.style.width = shape.width + 'px';
  element.style.height = shape.height + 'px';
  if (shape.pathData) element.style.clipPath = 'path("' + shape.pathData + '")';
  if (!shape.appearance.material) return;
  const handle = element.parentElement.querySelector('[data-resize-handle]');
  if (!handle) return;
  const anchor = getNodeAnchor({ ...shape, x: 0, y: 0 }, shape.width, shape.height, -12);
  handle.style.left = anchor.x + 'px';
  handle.style.top = anchor.y + 'px';
}

function fitLines(content, height) {
  const title = content.querySelector('.membrane-title');
  if (!title) return;
  // The rest of the flex column includes padding, icon, label, gaps and domain.
  const style = getComputedStyle(content);
  const siblings = Array.from(content.children).filter(el => el !== title);
  const overhead = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    + siblings.reduce((sum, el) => sum + el.offsetHeight, 0)
    + siblings.length * (parseFloat(style.rowGap) || 0);
  const line = parseFloat(getComputedStyle(title).lineHeight);
  const count = Math.max(1, Math.floor((height - overhead + .5) / line));
  title.style.setProperty('--visible-lines', String(count));
}

// Read all text sizes before writing wrapper sizes. Only text is observed:
// changing a shell's width must not feed back into its intrinsic text width.
export function createNodeMeasurements(host, invalidate) {
  const entries = new Map();
  const byId = new Map();
  const observer = new ResizeObserver((changes) => {
    const changed = changes.map(change => change.target).filter(el => entries.has(el));
    if (changed.length && sync(changed)) invalidate();
  });
  const sizes = new Map();
  function sync(contents = [...entries.keys()]) {
    const changes = contents.map(content => {
      const entry = entries.get(content);
      if (entry.manual) return null;
      const old = sizes.get(entry.id);
      if (old && old.textWidth === content.offsetWidth && old.textHeight === content.offsetHeight) return null;
      const shape = measure(content, entry.appearance, entry.centered);
      return { ...entry, shape, textWidth: content.offsetWidth, textHeight: content.offsetHeight };
    }).filter(Boolean);
    for (const { id, element, shape, textWidth, textHeight } of changes) {
      sizes.set(id, { shape, textWidth, textHeight });
      applyShape(element, shape);
    }
    return changes.length;
  }
  return {
    add(id, position, appearance, centered = false) {
      const element = position.querySelector('.membrane-node');
      const content = element.querySelector('.membrane-content');
      entries.set(content, { id, element, appearance, centered });
      byId.set(id, content);
      observer.observe(content);
    },
    setSize(id, size, centered = false) {
      const content = byId.get(id);
      const entry = entries.get(content);
      if (!entry) return;
      const { element, appearance } = entry;
      entry.centered = centered;
      sizes.delete(id);
      if (!size) {
        if (entry.manual) observer.observe(content);
        entry.manual = false;
        content.style.removeProperty('--content-width');
        content.querySelector('.membrane-title')?.style.removeProperty('--visible-lines');
        sync([content]);
        return;
      }
      if (!entry.manual) observer.unobserve(content);
      entry.manual = true;
      const shape = buildNodeGeometry(appearance, size);
      const bounds = contentBounds(shape);
      sizes.set(id, { shape });
      applyShape(element, shape);
      content.style.setProperty('--content-width', bounds.width + 'px');
      fitLines(content, bounds.height);
    },
    sync,
    get: id => sizes.get(id)?.shape,
    clear() {
      observer.disconnect();
      entries.clear();
      byId.clear();
      sizes.clear();
    },
    candidate(resource, appearance, centered = false) {
      const holder = document.createElement('div');
      holder.className = 'canvas-card-position';
      holder.dataset.cardType = resource.kind;
      if (appearance) holder.dataset.lens = appearance.shape;
      holder.style.visibility = 'hidden';
      holder.innerHTML = cardView({
        type: resource.kind, title: resource.title, knowledgeKind: resource.knowledge_kind,
        link: resource.link, appearance, controls: false,
      });
      host.append(holder);
      const card = holder.querySelector('.canvas-card');
      const shape = appearance
        ? measure(holder.querySelector('.membrane-content'), appearance, centered)
        : { width: card.offsetWidth, height: card.offsetHeight };
      holder.remove();
      return !appearance && centered ? gridAutoSize(shape) : shape;
    },
  };
}
