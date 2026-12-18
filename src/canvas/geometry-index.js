import { regionContainsPoint } from './context-region-geometry.js';

function labelContainsPoint(label, point, padding = 9) {
  return (
    point.x >= label.x - padding
    && point.x <= label.x + label.width + padding
    && point.y >= label.y - label.height / 2
    && point.y <= label.y + label.height / 2
  );
}

export function createGeometryIndex() {
  let scene = { regions: [], edges: [] };

  function setScene(nextScene) {
    scene = nextScene ?? { regions: [], edges: [] };
  }

  function findContext(point, { excludeContextItemId = null, handleOnly = false } = {}) {
    for (const region of [...scene.regions].reverse()) {
      if (region.contextItemId === excludeContextItemId) continue;

      for (let index = region.islands.length - 1; index >= 0; index -= 1) {
        const island = region.islands[index];
        if (
          (handleOnly || !regionContainsPoint(island, point))
          && !labelContainsPoint(island.label, point)
        ) continue;

        return {
          type: 'context-island',
          contextItemId: region.contextItemId,
          islandIndex: index,
          islandMemberIds: region.isEmpty
            ? [region.contextItemId]
            : island.memberIds,
          allMemberIds: region.allMemberIds,
          isEmpty: region.isEmpty,
        };
      }
    }
    return null;
  }

  function hitTestContext(point, options) {
    return findContext(point, options);
  }

  function hitTestContextHandle(point) {
    return findContext(point, { handleOnly: true });
  }

  function getBounds() {
    const islands = scene.regions.flatMap(({ islands: regionIslands }) => (
      regionIslands
    ));
    if (!islands.length) return null;
    return {
      left: Math.min(...islands.map(({ bounds }) => bounds.minX)),
      top: Math.min(...islands.map(({ bounds }) => bounds.minY)),
      right: Math.max(...islands.map(({ bounds }) => bounds.maxX)),
      bottom: Math.max(...islands.map(({ bounds }) => bounds.maxY)),
    };
  }

  function getContextGeometry(contextItemId) {
    const region = scene.regions.find((entry) => entry.contextItemId === contextItemId);
    if (!region) return null;
    return {
      contextItemId,
      isEmpty: region.isEmpty,
      islands: region.islands.map((island) => ({
        bounds: { ...island.bounds },
        memberIds: [...island.memberIds],
        label: island.label ? { ...island.label } : null,
      })),
    };
  }

  return Object.freeze({ setScene, hitTestContext, hitTestContextHandle, getBounds, getContextGeometry });
}
