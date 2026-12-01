const DEFAULT_MINIMAP_PADDING = 12;

function finite(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function validRectangle(rectangle) {
  return (
    Number.isFinite(rectangle?.x)
    && Number.isFinite(rectangle?.y)
    && Number.isFinite(rectangle?.width)
    && Number.isFinite(rectangle?.height)
  );
}

export function getVisibleWorldRect(camera, viewport) {
  const scale = Math.max(0.0001, finite(camera?.scale, 1));
  const viewportX = finite(viewport?.x);
  const viewportY = finite(viewport?.y);

  return {
    x: (viewportX - finite(camera?.x)) / scale,
    y: (viewportY - finite(camera?.y)) / scale,
    width: Math.max(1, finite(viewport?.width, 1)) / scale,
    height: Math.max(1, finite(viewport?.height, 1)) / scale,
  };
}

export function getMinimapBounds(scene, visibleWorld) {
  const rectangles = [];
  if (validRectangle(visibleWorld)) rectangles.push(visibleWorld);

  (scene?.cards ?? []).forEach((card) => {
    if (validRectangle(card)) rectangles.push(card);
  });
  (scene?.regions ?? []).forEach((region) => {
    region.islands.forEach(({ bounds }) => {
      if (!bounds) return;
      const rectangle = {
        x: bounds.minX,
        y: bounds.minY,
        width: bounds.maxX - bounds.minX,
        height: bounds.maxY - bounds.minY,
      };
      if (validRectangle(rectangle)) rectangles.push(rectangle);
    });
  });

  if (!rectangles.length) return { x: 0, y: 0, width: 1, height: 1 };
  const left = Math.min(...rectangles.map(({ x }) => x));
  const top = Math.min(...rectangles.map(({ y }) => y));
  const right = Math.max(...rectangles.map(({ x, width }) => x + width));
  const bottom = Math.max(...rectangles.map(({ y, height }) => y + height));

  return {
    x: left,
    y: top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

export function createMinimapProjection(
  bounds,
  width,
  height,
  { padding = DEFAULT_MINIMAP_PADDING } = {},
) {
  const safeWidth = Math.max(1, finite(width, 1));
  const safeHeight = Math.max(1, finite(height, 1));
  const safePadding = Math.max(0, finite(padding));
  const worldWidth = Math.max(1, finite(bounds?.width, 1));
  const worldHeight = Math.max(1, finite(bounds?.height, 1));
  const availableWidth = Math.max(1, safeWidth - safePadding * 2);
  const availableHeight = Math.max(1, safeHeight - safePadding * 2);
  const scale = Math.min(
    availableWidth / worldWidth,
    availableHeight / worldHeight,
  );
  const centerX = finite(bounds?.x) + worldWidth / 2;
  const centerY = finite(bounds?.y) + worldHeight / 2;
  const offsetX = safeWidth / 2 - centerX * scale;
  const offsetY = safeHeight / 2 - centerY * scale;

  return Object.freeze({
    scale,
    offsetX,
    offsetY,
    worldToMap(x, y) {
      return { x: offsetX + x * scale, y: offsetY + y * scale };
    },
    mapToWorld(x, y) {
      return { x: (x - offsetX) / scale, y: (y - offsetY) / scale };
    },
  });
}
