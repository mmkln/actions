import { withContextContract } from './context-contract.js';

export function createActionsApi({ request: send }) {
  const request = withContextContract(send);
  return Object.freeze({
    async getCanvas() {
      const canvas = await request('/canvas/?geometry=2');
      if (canvas.geometry_version !== 2) throw new Error('Canvas backend update required.');
      return canvas;
    },

    addItem(item) {
      return request('/canvas/items/', {
        method: 'POST',
        body: JSON.stringify(item),
      });
    },

    updateLayout({ baseRevision, changes }) {
      return request('/canvas/layout/', {
        method: 'PATCH',
        body: JSON.stringify({
          base_revision: baseRevision,
          changes: changes.map((change) => ({
            item_id: change.itemId,
            x: change.x,
            y: change.y,
            position_anchor: change.positionAnchor,
            ...(Object.hasOwn(change, 'width')
              ? { width: change.width, height: change.height }
              : {}),
            ...(Object.hasOwn(change, 'contextItemId')
              ? { context_item_id: change.contextItemId }
              : {}),
          })),
        }),
      });
    },

    replaceConnections({ sourceItemId, baseRevision, targetItemIds }) {
      return request(`/canvas/items/${sourceItemId}/connections/`, {
        method: 'PUT',
        body: JSON.stringify({
          base_revision: baseRevision,
          target_item_ids: targetItemIds,
        }),
      });
    },

    replaceRelations({ sourceItemId, kind, baseRevision, targetItemIds }) {
      return request(`/canvas/items/${sourceItemId}/relations/${kind}/`, {
        method: 'PUT',
        body: JSON.stringify({
          base_revision: baseRevision,
          target_item_ids: targetItemIds,
        }),
      });
    },

    removeItem(itemId) {
      return request(`/canvas/items/${itemId}/`, { method: 'DELETE' });
    },

    restoreItem(undoToken) {
      return request('/canvas/items/restore/', {
        method: 'POST',
        body: JSON.stringify({ undo_token: undoToken }),
      });
    },
  });
}

