import { drawMembrane } from './membrane/region-paint.js';
import { drawFallback } from './membrane/fallback-renderer.js';
import { nodeEmphasis } from './membrane/emphasis.js';
import { routeConnection } from './membrane/connection-routing.js';

function cssVariable(styles, name, fallback) {
  return styles.getPropertyValue(name).trim() || fallback;
}

export function readGeometryPalette(element) {
  const styles = getComputedStyle(element);
  return {
    light: element.ownerDocument.documentElement.dataset.theme === 'light',
    wire: cssVariable(styles, '--membrane-wire', '#a9d2ff'),
    motiveWire: cssVariable(styles, '--membrane-motive-wire', '#98ebfa'),
    activeWire: cssVariable(styles, '--membrane-active-wire', '#58ffeb'),
    accent: cssVariable(styles, '--accent', '#8661c7'),
    contextAccent: cssVariable(styles, '--context-color', '#8fb9f5'),
    decompositionAccent: cssVariable(
      styles,
      '--decomposition-accent',
      '#c986f4',
    ),
    sequenceAccent: cssVariable(
      styles,
      '--sequence-accent',
      '#b978ef',
    ),
    regionFill: cssVariable(
      styles,
      '--context-region-fill',
      'rgba(148, 112, 201, 0.055)',
    ),
    regionStroke: cssVariable(
      styles,
      '--context-region-stroke',
      'rgba(171, 137, 220, 0.62)',
    ),
    regionLabel: cssVariable(
      styles,
      '--context-region-label',
      'rgba(245, 239, 250, 0.94)',
    ),
    regionHoverFill: cssVariable(
      styles,
      '--context-region-hover-fill',
      'rgba(143, 185, 245, 0.07)',
    ),
    regionActiveFill: cssVariable(
      styles,
      '--context-region-active-fill',
      'rgba(143, 185, 245, 0.13)',
    ),
  };
}

function renderableScene(scene, createPath) {
  return {
    membrane: scene?.membrane,
    cards: scene?.cards ?? [],
    byId: new Map(scene?.cards?.map(card => [card.id, card])),
    lenses: (scene?.cards ?? []).filter(card => card.appearance?.material)
      .sort((a, b) => a.zIndex - b.zIndex),
    edges: scene?.edges ?? [],
    decompositionTree: scene?.decompositionTree ?? null,
    sequencePath: scene?.sequencePath ?? null,
    regions: (scene?.regions ?? []).map((region) => ({
      ...region,
      islands: region.islands.map((island) => ({
        ...island,
        renderPath: createPath(island.pathData),
      })),
    })),
  };
}

function drawSequencePath(context, path, palette, scale) {
  if (!path) return;
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 2 / scale;
  path.segments.forEach((segment) => {
    context.beginPath();
    context.moveTo(segment.start.x, segment.start.y);
    context.bezierCurveTo(
      segment.control1.x,
      segment.control1.y,
      segment.control2.x,
      segment.control2.y,
      segment.end.x,
      segment.end.y,
    );
    context.strokeStyle = palette.sequenceAccent;
    context.globalAlpha = segment.state === 'done' ? 0.88 : 0.5;
    context.stroke();
  });
  path.nodes.forEach((node) => {
    context.beginPath();
    context.arc(node.x, node.y, 6 / scale, 0, Math.PI * 2);
    context.fillStyle = palette.sequenceAccent;
    context.globalAlpha = node.state === 'current' ? 1 : 0.72;
    context.fill();
    if (node.state === 'current') {
      context.lineWidth = 5 / scale;
      context.strokeStyle = palette.sequenceAccent;
      context.globalAlpha = 0.2;
      context.stroke();
    }
  });
  context.restore();
}

function drawDecompositionTree(context, tree, palette, scale) {
  if (!tree) return;
  context.save();
  context.strokeStyle = palette.decompositionAccent;
  context.fillStyle = palette.decompositionAccent;
  context.globalAlpha = 0.9;
  context.lineWidth = 2 / scale;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  tree.paths.forEach(({ start, commands }) => {
    context.moveTo(start.x, start.y);
    commands.forEach((command) => {
      if (command.type === 'quadratic') {
        context.quadraticCurveTo(
          command.control.x,
          command.control.y,
          command.to.x,
          command.to.y,
        );
        return;
      }
      context.lineTo(command.to.x, command.to.y);
    });
  });
  context.stroke();
  tree.points.forEach(({ x, y }) => {
    context.beginPath();
    context.arc(x, y, 4 / scale, 0, Math.PI * 2);
    context.fill();
  });
  context.restore();
}

function drawArrow(context, geometry, size) {
  const { end, lastControl } = geometry;
  const angle = Math.atan2(end.y - lastControl.y, end.x - lastControl.x);
  context.beginPath();
  context.moveTo(end.x, end.y);
  context.lineTo(
    end.x - Math.cos(angle - Math.PI / 6) * size,
    end.y - Math.sin(angle - Math.PI / 6) * size,
  );
  context.lineTo(
    end.x - Math.cos(angle + Math.PI / 6) * size,
    end.y - Math.sin(angle + Math.PI / 6) * size,
  );
  context.closePath();
  context.fill();
}

function strokeWire(context, geometry) {
  const { start, firstControl, firstMidControl, midpoint, secondMidControl, lastControl, end } = geometry;
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.bezierCurveTo(firstControl.x, firstControl.y, firstMidControl.x, firstMidControl.y, midpoint.x, midpoint.y);
  context.bezierCurveTo(secondMidControl.x, secondMidControl.y, lastControl.x, lastControl.y, end.x, end.y);
  context.stroke();
}

function drawConnections(context, scene, palette, scale, emphasis) {
  scene.edges.forEach((edge) => {
    const { start, end } = edge.geometry;
    const level = Math.min(emphasis(edge.sourceId), emphasis(edge.targetId));
    const active = edge.draft || level > .8;
    const color = active ? palette.activeWire : edge.motive ? palette.motiveWire : palette.wire;

    context.save();
    context.globalAlpha = scene.membrane ? (active ? 1 : level + .25) : (edge.draft ? .9 : .46);
    context.strokeStyle = edge.sourceAnchor ? (palette.light ? '#376b9c' : '#79aace')
      : scene.membrane ? color : palette.accent;
    context.fillStyle = context.strokeStyle;
    context.lineWidth = (edge.draft ? 2.2 : scene.membrane ? 1.48 : 1.6) / scale;
    context.lineCap = 'round';
    strokeWire(context, edge.geometry);
    if (scene.membrane && !edge.sourceAnchor) {
      const radius = Math.max(1.8, Math.min(4, 5.7 * scale)) / scale;
      for (const point of [start, end]) {
        context.beginPath();
        context.arc(point.x, point.y, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (!scene.membrane || active) drawArrow(context, edge.geometry, (edge.sourceAnchor ? 11 : 8) / scale);
    context.restore();
  });
}

function drawLinkPreview(context, scene, hit, palette, scale, createPath) {
  if (!hit) return;
  const source = scene.byId.get(hit.sourceId);
  const target = scene.byId.get(hit.targetId);
  if (!source || (hit.targetId && !target)) return;
  const endpoint = target ?? { ...hit.worldPoint, width: 0, height: 0 };
  const path = routeConnection(source, endpoint, target ? scene.cards : [], hit.anchor);
  context.save();
  context.strokeStyle = palette.light ? '#007661' : '#00f5d6';
  context.fillStyle = context.strokeStyle;
  context.lineWidth = 2.4 / scale;
  context.setLineDash([10 / scale, 7 / scale]);
  strokeWire(context, path);
  context.setLineDash([]);
  drawArrow(context, path, 12 / scale);
  if (target) {
    const { x, y, width, height, pathData } = target;
    const gap = 4 / scale;
    context.translate(x - gap, y - gap);
    context.scale(1 + 2 * gap / width, 1 + 2 * gap / height);
    context.lineWidth = 1.8 / scale;
    if (pathData) context.stroke(createPath(pathData));
    else {
      context.beginPath();
      context.roundRect(0, 0, width, height, 12);
      context.stroke();
    }
  }
  context.restore();
}

function drawRegionFill(context, region, interaction, palette) {
  const highlighted = (
    interaction.activeContextId === region.contextItemId
    || interaction.dropTargetContextId === region.contextItemId
  );
  const hovered = interaction.hoveredContextId === region.contextItemId;
  context.fillStyle = highlighted
    ? palette.regionActiveFill
    : hovered
      ? palette.regionHoverFill
      : palette.regionFill;
  region.islands.forEach(({ renderPath }) => context.fill(renderPath));
}

function strokeWithLabelGap(context, island, draw) {
  const labelPadding = 9;
  const clipPath = new Path2D();
  clipPath.rect(-1000000, -1000000, 2000000, 2000000);
  clipPath.rect(
    island.label.x - labelPadding,
    island.label.y - island.label.height / 2,
    island.label.width + labelPadding * 2,
    island.label.height,
  );
  context.save();
  context.clip(clipPath, 'evenodd');
  draw();
  context.restore();
}

function drawRegionBorder(context, region, interaction, palette, scale, membrane) {
  const highlighted = (
    interaction.activeContextId === region.contextItemId
    || interaction.dropTargetContextId === region.contextItemId
  );
  context.strokeStyle = highlighted
    ? palette.contextAccent
    : palette.regionStroke;
  context.lineWidth = (highlighted ? 1.9 : 1.2) / scale;
  region.islands.forEach((island) => strokeWithLabelGap(context, island, () => {
    if (membrane) drawMembrane(context, island, palette.light, scale, highlighted);
    else context.stroke(island.renderPath);
  }));
}

function drawRegionLabels(context, region, palette) {
  region.islands.forEach(({ label }) => {
    const dotX = label.x + label.dotRadius;
    const textX = label.x + label.dotRadius * 2 + 10;
    context.save();
    context.fillStyle = palette.contextAccent;
    context.beginPath();
    context.arc(dotX, label.y, label.dotRadius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = palette.regionLabel;
    context.font = `600 ${label.fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillText(region.title, textX, label.y);
    context.restore();
  });
}

export function createGeometryCanvasRenderer({
  canvas,
  glass = null,
  getPalette = () => readGeometryPalette(canvas),
  createPath = (pathData) => new Path2D(pathData),
}) {
  const context = canvas.getContext('2d');
  let scene = renderableScene(null, createPath);
  let camera = { x: 0, y: 0, scale: 1 };
  let interaction = {
    hoveredContextId: null,
    activeContextId: null,
    dropTargetContextId: null,
  };
  let cssWidth = 0;
  let cssHeight = 0;
  let pixelRatio = 1;

  function render() {
    if (!cssWidth || !cssHeight) return;
    const palette = getPalette();
    const scale = Math.max(0.0001, camera.scale);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(
      pixelRatio * scale,
      0,
      0,
      pixelRatio * scale,
      pixelRatio * camera.x,
      pixelRatio * camera.y,
    );

    scene.regions.forEach((region) => {
      drawRegionFill(context, region, interaction, palette);
    });
    drawDecompositionTree(
      context,
      scene.decompositionTree,
      palette,
      scale,
    );
    drawSequencePath(context, scene.sequencePath, palette, scale);
    const emphasis = nodeEmphasis(scene.edges, interaction.activeIds);
    drawConnections(context, scene, palette, scale, emphasis);
    drawLinkPreview(context, scene, interaction.linkPreview, palette, scale, createPath);
    scene.regions.forEach((region) => {
      drawRegionBorder(context, region, interaction, palette, scale, scene.membrane);
    });
    scene.regions.forEach((region) => drawRegionLabels(context, region, palette));
    const lenses = interaction.draftLens ? [...scene.lenses, interaction.draftLens] : scene.lenses;
    if (scene.membrane && !glass?.draw(lenses, camera, palette.light, emphasis)) {
      drawFallback(context, lenses, palette.light, emphasis);
    }
  }

  function resize(width, height, dpr = globalThis.devicePixelRatio || 1) {
    cssWidth = Math.max(1, Math.round(width));
    cssHeight = Math.max(1, Math.round(height));
    pixelRatio = Math.max(1, dpr || 1);
    canvas.width = Math.round(cssWidth * pixelRatio);
    canvas.height = Math.round(cssHeight * pixelRatio);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    glass?.resize(cssWidth, cssHeight, pixelRatio);
    render();
  }

  return Object.freeze({
    setScene(nextScene) {
      scene = renderableScene(nextScene, createPath);
    },
    setCamera(nextCamera) {
      camera = { ...nextCamera };
    },
    setInteraction(nextInteraction) {
      interaction = { ...interaction, ...nextInteraction };
    },
    resize,
    render,
  });
}
