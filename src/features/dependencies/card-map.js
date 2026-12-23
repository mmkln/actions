import { createGeometryCanvasRenderer, readGeometryPalette } from '../../canvas/geometry-canvas-renderer.js';
import { createCanvasViewportController, fitCameraToBounds } from '../../canvas/viewport-controller.js';
import { createCanvasInteractionController } from '../../canvas/interaction-controller.js';
import { syncCanvasGrid } from '../../canvas/grid-projection.js';
import { createNodeMeasurements } from '../../canvas/membrane/measurements.js';
import { createVisualNode } from '../../ui/visual-node.js';
import { bindHandle } from './gestures.js';
import { boundsOf, layoutCards, visibleActions } from './card-layout.js';
import { makeWire, hitWire, drawCardWires } from './card-wires.js';

export function createCardMap(get, select, remember, { busy, defaultKind, open }, { createGlassRenderer, themeController }) {
  const surface = get('surface'), world = get('nodes'), port = get('port');
  const canvas = surface.querySelector('canvas');
  const elements = new Map();
  let model, selected, scope, hovered, draft, frame, width = 1, height = 1;
  let cards = new Map(), wires = [];
  const glass = createGlassRenderer?.(get('glass'), invalidate);
  const renderer = createGeometryCanvasRenderer({
    canvas, glass, drawEdges: drawCardWires,
    getPalette() {
      const styles = getComputedStyle(surface);
      return {
        ...readGeometryPalette(surface),
        sequence: styles.getPropertyValue('--membrane-lavender').trim(),
        blocking: styles.getPropertyValue('--coral').trim(),
      };
    },
  });
  const measurements = createNodeMeasurements(world, () => arrange(true));
  const camera = createCanvasViewportController({
    viewport: surface, world, minimumScale: .15,
    onRender(view) {
      renderer.setCamera(view);
      syncCanvasGrid(surface, view);
      invalidate();
    },
    onCommit: () => remember(snapshot()),
  });
  function snapshot() {
    return { layout: 'cards', scope, width, height, ...camera.getCamera() };
  }
  function invalidate() {
    if (!frame) frame = requestAnimationFrame(() => {
      frame = null;
      renderer.render();
      placePort();
    });
  }
  function anchor(id) {
    const card = cards.get(id);
    if (!card) return null;
    const view = camera.getCamera();
    const left = view.x + card.x * view.scale;
    const right = left + card.width * view.scale;
    const top = view.y + card.y * view.scale;
    const bottom = top + card.height * view.scale;
    return { left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2, r: (right - left) / 2 };
  }
  function placePort() {
    if (handle.active()) return;
    const id = hovered ?? selected;
    const p = anchor(id);
    port.hidden = !!draft || !p;
    if (port.hidden) return;
    port.dataset.source = id;
    port.style.left = p.right - Math.min(24, p.r * .2) + 'px';
    port.style.top = p.top + (p.y - p.top) * .24 + 'px';
  }
  function preview(id) {
    hovered = id;
    renderer.setInteraction({ activeIds: new Set([id ?? selected]) });
    placePort();
    invalidate();
  }
  function scene() {
    let edges = wires;
    if (draft) {
      const { source, target, point, reverse, edge, kind = defaultKind } = draft;
      const link = { from: reverse ? target : source, to: reverse ? source : target, type: kind };
      const view = camera.getCamera();
      const endpoint = !target && point ? {
        x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale, width: 0, height: 0,
      } : null;
      const wire = makeWire(link, cards, [...cards.values()], endpoint);
      if (wire) edges = [...wires.filter(w => w.edge !== edge), { ...wire, draft: true }];
    }
    renderer.setScene({ membrane: true, cards: [...cards.values()], edges });
    invalidate();
  }
  function setDraft(next) {
    draft = next;
    scene();
    placePort();
  }
  const locate = event => {
    const rect = surface.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const handle = bindHandle(port, {
    busy, open, locate, preview: setDraft,
    hit: e => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node-id]')?.dataset.nodeId,
  });
  const navigation = createCanvasInteractionController({
    viewport: surface, clientToWorld: camera.clientToWorld,
    isBlocked: () => !model || handle.active() || !!draft,
    hitTestContextHandle: () => null,
    canSelect: () => false,
    getCamera: camera.getCamera,
    onPanBy: camera.panBy,
    onPanPreview: camera.reset,
    onPanCancel: camera.reset,
    onCameraCommit: camera.commit,
    onWheelZoom: camera.zoomByWheel,
  });
  let down;
  surface.addEventListener('pointerdown', event => { down = locate(event); }, true);
  surface.onclick = event => {
    if (!down || busy() || draft || event.target.closest('[data-node-id],button')) return;
    const point = locate(event);
    if (Math.hypot(point.x - down.x, point.y - down.y) > 5) return;
    const edge = hitWire(canvas.getContext('2d'), wires,
      camera.clientToWorld({ x: event.clientX, y: event.clientY }), camera.getCamera().scale);
    if (edge) open({ source: edge.from, target: edge.to, edge, point });
  };
  surface.onpointermove = event => {
    if (handle.active() || draft || event.target === port) return;
    const id = event.target.closest('[data-node-id]')?.dataset.nodeId;
    if (id !== hovered) {
      // Allow crossing the clipped corner between the card and its handle.
      const p = anchor(hovered);
      const { x, y } = locate(event);
      if (!id && p && x > p.left - 10 && x < p.right + 12 && y > p.top - 18 && y < p.bottom + 10) return;
      preview(id);
    }
  };
  surface.onpointerleave = () => { if (!handle.active()) preview(null); };

  function fit(items, min = .4) {
    const bounds = boundsOf(items);
    const next = fitCameraToBounds(bounds, { width, height: height - 52 }, {
      padding: Math.min(64, width * .07, height * .09), minimumScale: min, maximumScale: .88,
    });
    next.y += 26;
    camera.reset(next);
  }
  function clipped(p) {
    return p.left < 8 || p.right > width - 8 || p.top < 62 || p.bottom > height - 8;
  }
  function reveal(id) {
    const p = anchor(id);
    if (p && clipped(p)) {
      camera.panBy(width / 2 - p.x, height / 2 + 26 - p.y);
    }
  }
  function arrange(refit) {
    if (!model || !elements.size) return;
    const sizes = new Map([...elements.keys()].map(id => [id, measurements.get(id)]));
    cards = layoutCards(model, sizes, width / height);
    const all = [...cards.values()];
    for (const { id, x, y } of all) {
      elements.get(id).style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    }
    wires = model.edges.map(edge => makeWire(edge, cards, all)).filter(Boolean);
    scene();
    if (refit) {
      fit(all);
      reveal(selected);
    }
    placePort();
  }
  function resize() {
    if (!surface.clientWidth || !surface.clientHeight) return;
    if (width === surface.clientWidth && height === surface.clientHeight) return;
    width = surface.clientWidth;
    height = surface.clientHeight;
    renderer.resize(width, height);
    arrange(true);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(surface);
  const unsubscribe = themeController.subscribe(invalidate);
  function mountCards() {
    measurements.clear();
    elements.clear();
    const nodes = document.createDocumentFragment();
    let visible = visibleActions(model, scope);
    // Removing an edge may have detached the selection from the saved branch.
    if (!visible.has(selected)) {
      scope = selected;
      visible = visibleActions(model, scope);
    }
    for (const id of visible) {
      const node = model.nodes.get(id);
      const element = createVisualNode(id, { type: 'action', title: node.title, controls: false }, measurements);
      const button = element.querySelector('.canvas-card');
      button.dataset.nodeId = button.dataset.actionId = id;
      button.dataset.state = node.state;
      button.setAttribute('role', 'button');
      button.setAttribute('aria-label', node.title);
      button.tabIndex = 0;
      button.onpointerdown = e => { if (!e.button) e.stopPropagation(); };
      button.onclick = () => { if (!busy()) select(id, 'select'); };
      button.ondblclick = () => { if (!busy()) select(id, 'branch'); };
      button.onfocus = () => {
        if (button.matches(':focus-visible')) {
          reveal(id);
          preview(id);
        }
      };
      button.onkeydown = e => {
        if (busy() || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Enter' || e.key === ' ') button.click();
        else if (e.key === '+') open({ source: id });
        else return;
        e.preventDefault();
      };
      elements.set(id, element);
      nodes.append(element);
    }
    world.replaceChildren(nodes);
    measurements.sync();
  }
  function clear() {
    handle.cancel();
    navigation.reset();
    measurements.clear();
    elements.clear();
    world.replaceChildren();
    cards.clear();
    wires = [];
    model = selected = scope = draft = hovered = null;
    port.hidden = true;
    scene();
  }
  return {
    show(next, info, saved, mode, routeId) {
      const id = info.node.id;
      const restore = saved?.layout === 'cards';
      let focus = scope;
      if (restore) focus = saved.scope;
      else if (!model || mode === 'branch' || !cards.has(id)) focus = routeId;
      if (!next.nodes.has(focus)) focus = null;
      const rebuild = next !== model || focus !== scope;
      model = next;
      selected = id;
      scope = focus;
      resize();
      if (rebuild) {
        mountCards();
        arrange(!restore);
      }
      if (restore && saved.scope === scope && saved.width === width && saved.height === height) camera.reset(saved);
      else if (restore || mode === 'branch') fit(cards.values());
      for (const [key, element] of elements) {
        element.querySelector('[data-node-id]').setAttribute('aria-pressed', String(key === id));
      }
      if (!restore || rebuild || width !== saved.width || height !== saved.height) reveal(id);
      preview(null);
      remember(snapshot());
    },
    revealPair(from, to) {
      const pair = [cards.get(from), cards.get(to)];
      if (pair.every(Boolean) && [from, to].some(id => clipped(anchor(id)))) {
        fit(pair, .15);
        placePort();
        remember(snapshot());
      }
    },
    snapshot, clear, preview, anchor, setDraft, cancelDrag: handle.cancel,
    destroy() {
      observer.disconnect();
      unsubscribe?.();
      handle.destroy();
      navigation.destroy();
      measurements.clear();
      camera.destroy();
      glass?.destroy();
      cancelAnimationFrame(frame);
    },
  };
}
