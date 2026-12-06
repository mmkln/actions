export function createThoughtsConnectionApi({ request }) {
  const path = '/integrations/flying-thoughts/connection/';
  return Object.freeze({
    status: () => request(path, { cache: 'no-store' }),
    connect: (token) => request(path, { method: 'PUT', body: JSON.stringify({ token }) }),
    disconnect: () => request(path, { method: 'DELETE' }),
  });
}
