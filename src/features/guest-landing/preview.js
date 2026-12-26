import { createGeometryCanvasRenderer, readGeometryPalette } from '../../canvas/geometry-canvas-renderer.js';
import { routeConnection } from '../../canvas/membrane/connection-routing.js';
import { createNodeMeasurements } from '../../canvas/membrane/measurements.js';
import { createVisualNode } from '../../ui/visual-node.js';
import { example, connections, island } from './example.js';

export function mountGuestPreview(host, createGlassRenderer, themeController) {
  host.innerHTML = `
    <canvas class="geometry-canvas"></canvas>
    <canvas class="glass-canvas"></canvas>
    <div class="canvas-world"></div>
  `;
  const world = host.querySelector('.canvas-world');
  const glass = createGlassRenderer?.(host.querySelector('.glass-canvas'), paint);
  const renderer = createGeometryCanvasRenderer({
    canvas: host.querySelector('.geometry-canvas'), glass,
    getPalette: () => readGeometryPalette(host),
  });
  const measurements = createNodeMeasurements(world, arrange);
  const nodes = example.map(node => {
    const element = createVisualNode(node.id, { ...node, controls: false }, measurements);
    world.append(element);
    return { ...node, element };
  });

  function paint() {
    renderer.render();
  }

  function arrange() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    measurements.sync();
    const scale = Math.min(width / 1000, height / 880);
    const x = (width - 1000 * scale) / 2, y = (height - 840 * scale) / 2;
    world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    const cards = nodes.map(({ id, type, element, x, y }) => {
      const shape = measurements.get(id);
      const left = x - shape.width / 2, top = y - shape.height / 2;
      element.style.transform = `translate(${left}px, ${top}px)`;
      return { id, kind: type, x: left, y: top, ...shape };
    });
    const card = id => cards.find(node => node.id === id);
    const edges = connections.map(([sourceId, targetId]) => ({
      sourceId, targetId,
      geometry: sourceId === 'hypothesis'
        ? routeConnection(card(sourceId), card(targetId), cards, 'bottom', 'top')
        : routeConnection(card(sourceId), card(targetId), cards),
    }));
    renderer.setCamera({ x, y, scale });
    renderer.setScene({ membrane: true, cards, edges, regions: [{ islands: [island] }] });
    renderer.resize(width, height);
  }

  const observer = new ResizeObserver(arrange);
  observer.observe(host);
  const unsubscribe = themeController.subscribe(paint);
  arrange();
  return () => {
    unsubscribe();
    observer.disconnect();
    measurements.clear();
    glass?.destroy();
    host.replaceChildren();
  };
}
