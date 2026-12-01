import {
  ConnectionKind,
  getOutgoingTargetIds,
} from '../../canvas/connections.js';
import { CARD_TYPES } from '../../domain/card-types.js';

export function decompositionTargetIds(connections, parentId) {
  if (!parentId) return [];
  return getOutgoingTargetIds(
    connections ?? [],
    parentId,
    ConnectionKind.DECOMPOSES,
  );
}

export function isDecompositionStep({
  resource,
  parentId,
  connections,
  findItem,
}) {
  if (!parentId || resource?.kind !== CARD_TYPES.ACTION) return false;
  const item = findItem(resource);
  return Boolean(
    item && decompositionTargetIds(connections, parentId).includes(item.id)
  );
}

export function createDecompositionUseCases({
  getSnapshot,
  findItem,
  placeResource,
  replaceRelations,
  commitRelations,
  waitForIdle = async () => {},
  isBusy = () => false,
  setBusy = () => {},
  onChanged = () => {},
  onConflict = async () => {},
  onError = () => {},
}) {
  function targetIds(parentId) {
    return decompositionTargetIds(getSnapshot().connections, parentId);
  }

  function resourceIsStep(parentId, resource) {
    return isDecompositionStep({
      resource,
      parentId,
      connections: getSnapshot().connections,
      findItem,
    });
  }

  async function attachChild(parentId, item) {
    const initial = getSnapshot();
    if (
      !initial.canvas
      || !parentId
      || item?.kind !== CARD_TYPES.ACTION
      || item.id === parentId
      || targetIds(parentId).includes(item.id)
    ) return item ?? null;

    await waitForIdle();
    if (isBusy()) throw new Error('The canvas is busy. Try again.');

    setBusy(true);
    try {
      const current = getSnapshot();
      if (!current.canvas) throw new Error('The canvas is unavailable.');
      const existingTargetIds = decompositionTargetIds(
        current.connections,
        parentId,
      );
      if (existingTargetIds.includes(item.id)) return item;

      const result = await replaceRelations({
        sourceItemId: parentId,
        kind: ConnectionKind.DECOMPOSES,
        baseRevision: current.canvas.revision,
        targetItemIds: [...existingTargetIds, item.id],
      });
      commitRelations({ parentId, result });
      onChanged();
      return item;
    } catch (error) {
      if (error.status === 409) await onConflict(error);
      onError(error);
      throw error;
    } finally {
      setBusy(false);
    }
  }

  async function addStep(parentId, resource) {
    if (resource?.kind !== CARD_TYPES.ACTION) {
      throw new Error('Only Actions can be added as decomposition steps.');
    }
    const item = findItem(resource) ?? await placeResource(resource);
    if (!item) throw new Error('Couldn’t place this Action on the canvas.');
    return attachChild(parentId, item);
  }

  return Object.freeze({
    addStep,
    attachChild,
    isStep: resourceIsStep,
    targetIds,
  });
}
