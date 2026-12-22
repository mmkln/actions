export function createRequirementGraphApi({ request }) {
  const base = '/sources/majom/requirements/';
  return Object.freeze({
    getGraph({ signal } = {}) {
      return request(base + 'graph/', { signal });
    },
    createRelation({ sourceId, targetId }) {
      return request(base + 'dependencies/', {
        method: 'POST',
        body: JSON.stringify({ source_id: sourceId, target_id: targetId }),
      });
    },
    deleteRelation(id) {
      return request(base + 'dependencies/' + encodeURIComponent(id) + '/', { method: 'DELETE' });
    },
  });
}
