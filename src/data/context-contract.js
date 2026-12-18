// Opt in only for canvas and catalog requests while older tabs use the previous schema.
export function withContextContract(request) {
  return (path, options) => request(`${path}${path.includes('?') ? '&' : '?'}contract=2`, options);
}
