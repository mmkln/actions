// A parent passes down its restrictions, not its children's unfinished status.
// "completing" is a local what-if, never an update to the original graph.
export function calculateAvailability({ nodes, order }, completing = null) {
  const done = (id) => id === completing || nodes.get(id).action.completed;
  const states = new Map();
  const ready = new Set();
  for (const id of order) {
    const node = nodes.get(id);
    const parent = states.get(node.parent);
    const closed = parent === 'closed' || parent === 'done';
    const blocked = parent === 'locked' || node.incoming.some((edge) => !done(edge.from));
    let state;
    if (done(id)) state = 'done';
    else if (closed) state = 'closed';
    else if (blocked) state = 'locked';
    else state = node.children.every(done) ? 'ready' : 'group';
    states.set(id, state);
    if (state === 'ready') ready.add(id);
  }
  return { states, ready };
}
