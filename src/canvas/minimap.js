import {
  createMinimapProjection,
  getMinimapBounds,
  getVisibleWorldRect,
} from './minimap-projection.js';

const MIN_CARD_WIDTH = 4;
const MIN_CARD_HEIGHT = 3;

function cssVariable(styles, name, fallback) {
  return styles.getPropertyValue(name).trim() || fallback;
}

function readPalette(canvas) {
  const styles = getComputedStyle(canvas);
  return {
    regionFill: cssVariable(
      styles,
      '--minimap-region-fill',
      'rgba(148, 112, 201, 0.12)',
    ),
    regionStroke: cssVariable(
      styles,
      '--minimap-region-stroke',
      'rgba(171, 137, 220, 0.7)',
    ),
    connection: cssVariable(
      styles,
      '--minimap-connection',
      'rgba(171, 137, 220, 0.5)',
    ),
    viewportFill: cssVariable(
      styles,
      '--minimap-viewport-fill',
      'rgba(143, 185, 245, 0.1)',
    ),
    viewportStroke: cssVariable(
      styles,
      '--minimap-viewport-stroke',
      'rgba(174, 206, 252, 0.92)',
    ),
    card: {
      coral: cssVariable(styles, '--membrane-action', '#ff7658'),
      teal: cssVariable(styles, '--membrane-motive', '#23c9b0'),
      blue: cssVariable(styles, '--membrane-hypothesis', '#469aff'),
      amber: cssVariable(styles, '--membrane-question', '#ffca66'),
      cyan: cssVariable(styles, '--membrane-cyan', '#74e6f5'),
      lavender: cssVariable(styles, '--membrane-lavender', '#dbb5ff'),
      mint: cssVariable(styles, '--membrane-mint', '#63efda'),
      ice: cssVariable(styles, '--requirement-color', '#bce4fa'),
      motive: '#23c9b0',
      action: cssVariable(styles, '--action-card-paper-light', '#3b82f6'),
      thought: cssVariable(styles, '--thought-card-paper', '#fff7d6'),
      achievement: cssVariable(styles, '--achievement-card-paper-light', '#eef7e4'),
      task: cssVariable(styles, '--task-card-paper-light', '#fee8df'),
      requirement: cssVariable(styles, '--requirement-card-paper-light', '#f1eee8'),
      gap: cssVariable(styles, '--gap-card-paper-hover', '#f4f0f7'),
    },
    cardFallback: cssVariable(styles, '--accent', '#8661c7'),
  };
}

function renderableScene(scene) {
  return {
    cards: scene?.cards ?? [],
    edges: scene?.edges ?? [],
    regions: (scene?.regions ?? []).map((region) => ({
      ...region,
      islands: region.islands.map((island) => ({
        ...island,
        renderPath: new Path2D(island.pathData),
      })),
    })),
  };
}

function drawRegions(context, scene, projection, palette) {
  context.save();
  context.translate(projection.offsetX, projection.offsetY);
  context.scale(projection.scale, projection.scale);
  context.fillStyle = palette.regionFill;
  context.strokeStyle = palette.regionStroke;
  context.lineWidth = 1.15 / projection.scale;
  scene.regions.forEach((region) => {
    region.islands.forEach(({ renderPath }) => {
      context.fill(renderPath);
      context.stroke(renderPath);
    });
  });
  context.restore();
}

function drawConnections(context, scene, projection, palette) {
  context.save();
  context.translate(projection.offsetX, projection.offsetY);
  context.scale(projection.scale, projection.scale);
  context.strokeStyle = palette.connection;
  context.lineCap = 'round';
  context.lineWidth = 1 / projection.scale;
  scene.edges.forEach(({ geometry }) => {
    const {
      start,
      firstControl,
      firstMidControl,
      midpoint,
      secondMidControl,
      lastControl,
      end,
    } = geometry;
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.bezierCurveTo(
      firstControl.x,
      firstControl.y,
      firstMidControl.x,
      firstMidControl.y,
      midpoint.x,
      midpoint.y,
    );
    context.bezierCurveTo(
      secondMidControl.x,
      secondMidControl.y,
      lastControl.x,
      lastControl.y,
      end.x,
      end.y,
    );
    context.stroke();
  });
  context.restore();
}

function drawCards(context, scene, projection, palette) {
  scene.cards.forEach((card) => {
    const point = projection.worldToMap(card.x, card.y);
    const width = Math.max(MIN_CARD_WIDTH, card.width * projection.scale);
    const height = Math.max(MIN_CARD_HEIGHT, card.height * projection.scale);
    const radius = Math.min(2.5, width / 3, height / 3);
    const shape = card.appearance?.shape;
    const colorKey = card.appearance?.accent ?? card.appearance?.material ?? card.kind;
    context.fillStyle = palette.card[colorKey] ?? palette.cardFallback;
    context.beginPath();
    if (shape === 'text' || shape === 'ellipse') {
      const rx = shape === 'text' ? 1.65 : width / 2;
      const ry = shape === 'text' ? 1.65 : height / 2;
      context.ellipse(point.x + width / 2, point.y + height / 2, rx, ry, 0, 0, Math.PI * 2);
    } else if (card.pathData) {
      context.save();
      context.translate(point.x, point.y);
      context.scale(width / card.width, height / card.height);
      context.fill(new Path2D(card.pathData));
      context.restore();
      return;
    } else {
      context.roundRect(point.x, point.y, width, height, radius);
    }
    context.fill();
  });
}

function drawViewport(context, visibleWorld, projection, palette) {
  const point = projection.worldToMap(visibleWorld.x, visibleWorld.y);
  const width = visibleWorld.width * projection.scale;
  const height = visibleWorld.height * projection.scale;
  context.fillStyle = palette.viewportFill;
  context.strokeStyle = palette.viewportStroke;
  context.lineWidth = 1.4;
  context.fillRect(point.x, point.y, width, height);
  context.strokeRect(point.x, point.y, width, height);
}

export function createCanvasMinimap({
  canvas,
  onNavigate,
  requestFrame = globalThis.requestAnimationFrame,
  cancelFrame = globalThis.cancelAnimationFrame,
}) {
  const context = canvas.getContext('2d');
  let scene = renderableScene(null);
  let camera = { x: 0, y: 0, scale: 1 };
  let viewport = { width: 1, height: 1 };
  let projection = null;
  let dragProjection = null;
  let dragWorldOffset = { x: 0, y: 0 };
  let pointerId = null;
  let frameId = null;

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    const width = Math.max(0, bounds.width);
    const height = Math.max(0, bounds.height);
    if (!width || !height) return null;
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  }

  function draw() {
    frameId = null;
    const size = resizeCanvas();
    if (!size) return;
    const visibleWorld = getVisibleWorldRect(camera, viewport);
    const activeProjection = dragProjection ?? createMinimapProjection(
      getMinimapBounds(scene, visibleWorld),
      size.width,
      size.height,
    );
    projection = activeProjection;
    context.clearRect(0, 0, size.width, size.height);
    const palette = readPalette(canvas);
    drawRegions(context, scene, activeProjection, palette);
    drawConnections(context, scene, activeProjection, palette);
    drawCards(context, scene, activeProjection, palette);
    drawViewport(context, visibleWorld, activeProjection, palette);
  }

  function requestRender() {
    if (frameId !== null) return;
    frameId = requestFrame(draw);
  }

  function eventToWorldPoint(event) {
    const activeProjection = dragProjection ?? projection;
    if (!activeProjection) return null;
    const bounds = canvas.getBoundingClientRect();
    return activeProjection.mapToWorld(
      event.clientX - bounds.left,
      event.clientY - bounds.top,
    );
  }

  function navigate(event) {
    const point = eventToWorldPoint(event);
    if (!point) return;
    onNavigate({
      x: point.x + dragWorldOffset.x,
      y: point.y + dragWorldOffset.y,
    });
  }

  function handlePointerDown(event) {
    if (event.button !== 0 || !projection) return;
    event.preventDefault();
    event.stopPropagation();
    canvas.focus({ preventScroll: true });
    pointerId = event.pointerId;
    dragProjection = projection;
    const point = eventToWorldPoint(event);
    const visibleWorld = getVisibleWorldRect(camera, viewport);
    const insideViewport = point && (
      point.x >= visibleWorld.x
      && point.x <= visibleWorld.x + visibleWorld.width
      && point.y >= visibleWorld.y
      && point.y <= visibleWorld.y + visibleWorld.height
    );
    dragWorldOffset = insideViewport
      ? {
          x: visibleWorld.x + visibleWorld.width / 2 - point.x,
          y: visibleWorld.y + visibleWorld.height / 2 - point.y,
        }
      : { x: 0, y: 0 };
    canvas.setPointerCapture(pointerId);
    canvas.classList.add('is-navigating');
    navigate(event);
  }

  function handlePointerMove(event) {
    if (event.pointerId === pointerId) navigate(event);
  }

  function stopNavigation(event) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    dragProjection = null;
    dragWorldOffset = { x: 0, y: 0 };
    canvas.classList.remove('is-navigating');
    requestRender();
  }

  function handleKeyDown(event) {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      return;
    }
    event.preventDefault();
    const visibleWorld = getVisibleWorldRect(camera, viewport);
    const point = {
      x: visibleWorld.x + visibleWorld.width / 2,
      y: visibleWorld.y + visibleWorld.height / 2,
    };
    if (event.key === 'ArrowLeft') point.x -= visibleWorld.width * 0.18;
    if (event.key === 'ArrowRight') point.x += visibleWorld.width * 0.18;
    if (event.key === 'ArrowUp') point.y -= visibleWorld.height * 0.18;
    if (event.key === 'ArrowDown') point.y += visibleWorld.height * 0.18;
    onNavigate(point);
  }

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', stopNavigation);
  canvas.addEventListener('pointercancel', stopNavigation);
  canvas.addEventListener('keydown', handleKeyDown);
  const resizeObserver = new ResizeObserver(requestRender);
  resizeObserver.observe(canvas);

  return Object.freeze({
    setScene(nextScene) {
      scene = renderableScene(nextScene);
      requestRender();
    },
    setView(nextView) {
      camera = { ...camera, ...nextView.camera };
      viewport = { ...viewport, ...nextView.viewport };
      requestRender();
    },
    render: requestRender,
    destroy() {
      if (frameId !== null) cancelFrame(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', stopNavigation);
      canvas.removeEventListener('pointercancel', stopNavigation);
      canvas.removeEventListener('keydown', handleKeyDown);
    },
  });
}
