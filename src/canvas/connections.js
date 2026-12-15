export const MAX_CONNECTIONS_PER_ITEM = 32;

export const ConnectionKind = Object.freeze({
  RELATED: 'related',
  DECOMPOSES: 'decomposes',
});

export const ConnectionSpacing = Object.freeze({
  TIGHT: 'tight',
  NORMAL: 'normal',
  LOOSE: 'loose',
});

export function normalizeConnection(connection) {
  return Object.freeze({
    id: String(connection.id),
    origin: connection.origin ?? 'actions',
    sourceId: String(connection.source_item_id ?? connection.sourceId),
    targetId: String(connection.target_item_id ?? connection.targetId),
    kind: connection.kind ?? ConnectionKind.RELATED,
    spacing: connection.spacing ?? ConnectionSpacing.NORMAL,
    position: Number(connection.position ?? 0),
  });
}

export function getOutgoingTargetIds(connections, sourceId, kind = null) {
  return connections
    .filter((connection) => (
      connection.sourceId === sourceId
      && (kind === null || connection.kind === kind)
    ))
    .sort((left, right) => left.position - right.position)
    .map((connection) => connection.targetId);
}
