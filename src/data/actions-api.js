export function createActionsApi({ request }) {
  return Object.freeze({
    getCanvas() {
      return request('/canvas/');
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
            ...(Object.hasOwn(change, 'width')
              ? { width: change.width, height: change.height }
              : {}),
            ...(Object.hasOwn(change, 'vectorItemId')
              ? { vector_item_id: change.vectorItemId }
              : {}),
          })),
        }),
      });
    },

    setConnection({ sourceItemId, targetItemId, connected, baseRevision, sourceVersion }) {
      return request(`/canvas/items/${sourceItemId}/connections/`, {
        method: 'PATCH',
        body: JSON.stringify({
          base_revision: baseRevision,
          target_item_id: targetItemId,
          connected,
          source_version: sourceVersion,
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

