import { ConnectionKind, normalizeConnection } from './connections.js';

// Keep shared edges on their thought resources. Only the visible endpoints are canvas IDs.
export function projectThoughtConnections(connections, items, resourceFor) {
  const result = connections.filter(edge => edge.origin !== 'flying-thoughts');
  const pairs = new Set(result.filter(edge => edge.kind === ConnectionKind.RELATED)
    .map(edge => edge.sourceId + ':' + edge.targetId));
  const thoughts = new Map(items.filter(item => item.kind === 'thought')
    .map(item => [item.resource_id, item]));
  for (const source of thoughts.values()) {
    for (const edge of resourceFor(source)?.connections ?? []) {
      const target = thoughts.get(edge.target_id);
      if (!target || target === source) continue;
      const key = source.id + ':' + target.id;
      if (pairs.has(key)) continue;
      pairs.add(key);
      result.push(normalizeConnection({
        ...edge, id: 'thought:' + edge.id, origin: 'flying-thoughts',
        sourceId: source.id, targetId: target.id,
      }));
    }
  }
  return result;
}

export function applyThoughtConnection(resource, targetResourceId, result) {
  const connections = (resource.connections ?? []).filter(edge => edge.target_id !== targetResourceId);
  if (result.connection) {
    const { id, kind, spacing } = result.connection;
    connections.push({ id, kind, spacing, target_id: targetResourceId });
  }
  return { ...resource, version: result.source_version, connections };
}
