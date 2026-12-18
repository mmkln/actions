export function createActionGraphApi({ request }) {
  const endpoint = (id) => '/actions/relations/' + encodeURIComponent(id) + '/';
  return Object.freeze({
    getGraph({ signal } = {}) {
      return request('/actions/graph/', { signal });
    },
    createRelation({ sourceId, targetId, kind, position }) {
      return request('/actions/relations/', {
        method: 'POST',
        body: JSON.stringify({
          source_id: sourceId,
          target_id: targetId,
          kind,
          ...(kind === 'decomposition' && position != null ? { position } : {}),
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
