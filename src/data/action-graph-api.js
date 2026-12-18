export function createActionGraphApi({ request }) {
  const endpoint = (id) => '/actions/relations/' + encodeURIComponent(id) + '/';
  function writeRelation(path, method, { sourceId, targetId, kind, position }) {
    return request(path, {
      method,
      body: JSON.stringify({
        source_id: sourceId,
        target_id: targetId,
        kind,
        ...(kind === 'decomposition' && position != null ? { position } : {}),
      }),
    });
  }
  return Object.freeze({
    getGraph({ signal } = {}) {
      return request('/actions/graph/', { signal });
    },
    createRelation(edge) {
      return writeRelation('/actions/relations/', 'POST', edge);
    },
    updateRelation(id, edge) {
      return writeRelation(endpoint(id), 'PATCH', edge);
    },
    createLinkedAction({ existingActionId, requestId, title, direction, kind }) {
      return request('/actions/relations/with-action/', {
        method: 'POST',
        body: JSON.stringify({
          existing_action_id: existingActionId,
          request_id: requestId,
          title,
          direction,
          kind,
        }),
      });
    },
    moveRelation(id, position) {
      return request(endpoint(id), {
        method: 'PATCH',
        body: JSON.stringify({ position }),
      });
    },
    deleteRelation(id) {
      return request(endpoint(id), { method: 'DELETE' });
    },
  });
}
