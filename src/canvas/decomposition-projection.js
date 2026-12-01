import { ConnectionKind } from './connections.js';

export function projectDecomposition({ items, connections, rootItemId }) {
  const itemsById = new Map((items ?? []).map((item) => [item.id, item]));
  const root = itemsById.get(rootItemId);
  if (!root || root.kind !== 'action') return null;

  const relations = (connections ?? [])
    .filter((connection) => (
      connection.sourceId === rootItemId
      && connection.kind === ConnectionKind.DECOMPOSES
    ))
    .sort((left, right) => (
      left.position - right.position
      || left.id.localeCompare(right.id)
    ));
  const children = relations
    .map(({ targetId }) => itemsById.get(targetId))
    .filter((item) => item?.kind === 'action');

  return Object.freeze({
    mode: 'decomposition',
    root,
    children,
    items: Object.freeze([root, ...children]),
    relations: Object.freeze(relations),
  });
}
