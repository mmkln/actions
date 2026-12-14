export function nodeEmphasis(edges, active) {
  if (!active?.size) return () => .68;
  const neighbours = new Set();
  for (const { sourceId, targetId } of edges) {
    if (active.has(sourceId)) neighbours.add(targetId);
    if (active.has(targetId)) neighbours.add(sourceId);
  }
  return id => active.has(id) ? 1 : neighbours.has(id) ? .9 : .25;
}
