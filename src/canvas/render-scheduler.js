export function createCanvasRenderScheduler({
  requestFrame,
  cancelFrame,
  onFlush,
}) {
  let frameId = null;
  let renderAllItems = false;
  let geometrySceneDirty = false;
  let geometryPaintDirty = false;
  const itemIds = new Set();

  function reset() {
    renderAllItems = false;
    geometrySceneDirty = false;
    geometryPaintDirty = false;
    itemIds.clear();
  }

  function flush() {
    frameId = null;
    const update = {
      allItems: renderAllItems,
      itemIds: new Set(itemIds),
      rebuildGeometry: geometrySceneDirty,
      repaintGeometry: geometryPaintDirty,
    };
    reset();
    onFlush(update);
  }

  function request({
    allItems = false,
    items = [],
    rebuildGeometry = false,
    repaintGeometry = false,
  } = {}) {
    renderAllItems ||= allItems;
    geometrySceneDirty ||= rebuildGeometry;
    geometryPaintDirty ||= repaintGeometry || rebuildGeometry;
    items.forEach((itemId) => itemIds.add(itemId));
    if (frameId !== null) return;
    frameId = requestFrame(flush);
  }

  function cancel() {
    if (frameId !== null) cancelFrame(frameId);
    frameId = null;
    reset();
  }

  return Object.freeze({ request, cancel });
}
