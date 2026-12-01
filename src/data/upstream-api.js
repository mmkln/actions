export function createUpstreamApi({ request }) {
  return Object.freeze({
    list() {
      return request('/actions/upstream/');
    },

    create(title) {
      return request('/actions/', {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
    },

    move({ actionId, stage, position, baseRevision }) {
      return request(
        `/actions/${encodeURIComponent(actionId)}/upstream/`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            stage,
            position,
            base_revision: baseRevision,
          }),
        },
      );
    },
  });
}
