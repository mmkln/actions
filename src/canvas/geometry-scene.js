import { getConnectionPathGeometry } from './connection-geometry.js';
import { resolveBoardRect } from './board-geometry.js';
import {
  attachContextLabels,
  buildContextRegion,
} from './context-region-geometry.js';
import { buildDecompositionTreeGeometry } from './decomposition-geometry.js';
import { buildSequenceGeometry } from './sequence-geometry.js';
import { routeConnection } from './membrane/connection-routing.js';
import { buildMembraneRegions } from './membrane/region-geometry.js';

export const EMPTY_CONTEXT_GEOMETRY = Object.freeze({ width: 176, height: 54 });

function centeredCard(rectangle) {
  return {
    x: rectangle.x + rectangle.width / 2,
    y: rectangle.y + rectangle.height / 2,
    width: rectangle.width,
    height: rectangle.height,
  };
}

export function buildGeometryScene({
  items,
  connections,
  getCardRect,
  getContextTitle,
  contextKind = 'context',
  decomposition = null,
  sequence = null,
  membrane = false,
}) {
  const safeItems = items ?? [];
  const cards = safeItems
    .filter(({ kind }) => kind !== contextKind)
    .map((item) => {
      const rectangle = getCardRect(item.id);
      return rectangle
        ? { ...rectangle, kind: item.kind }
        : null;
    })
    .filter(Boolean);
  const cardsById = new Map(cards.map(card => [card.id, card]));
  const edges = (connections ?? [])
    .map((connection) => {
      const source = cardsById.get(connection.sourceId);
      const target = cardsById.get(connection.targetId);
      if (!source || !target) return null;
      if (membrane || connection.sourceAnchor) {
        return {
          ...connection,
          motive: source.kind === 'motive' || target.kind === 'motive',
          geometry: routeConnection(source, target, cards, connection.sourceAnchor),
        };
      }
      return {
        ...connection,
        geometry: getConnectionPathGeometry(centeredCard(source), centeredCard(target)),
      };
    })
    .filter(Boolean);

  const regions = safeItems
    .filter(({ kind }) => kind === contextKind)
    .map((contextItem) => {
      const members = safeItems.filter((item) => (
        item.context_item_id === contextItem.id
      ));
      const memberRectangles = members
        .map(({ id }) => cardsById.get(id))
        .filter(Boolean);
      const isEmpty = memberRectangles.length === 0;
      const rectangles = isEmpty
        ? [{
            id: contextItem.id,
            ...resolveBoardRect(contextItem, EMPTY_CONTEXT_GEOMETRY),
          }]
        : memberRectangles;
      const title = getContextTitle(contextItem);

      return {
        contextItemId: contextItem.id,
        title,
        isEmpty,
        allMemberIds: isEmpty
          ? [contextItem.id]
          : [contextItem.id, ...members.map(({ id }) => id)],
        islands: membrane
          ? attachContextLabels(title, buildMembraneRegions(rectangles, edges), 1.5)
          : attachContextLabels(title, buildContextRegion(rectangles)),
      };
    });

  let decompositionTree = null;
  if (decomposition) {
    const root = getCardRect(decomposition.rootId);
    const children = [
      ...decomposition.childIds.map(getCardRect).filter(Boolean),
      ...(decomposition.addStepRect ? [decomposition.addStepRect] : []),
    ];
    decompositionTree = buildDecompositionTreeGeometry({ root, children });
  }

  const sequencePath = sequence
    ? buildSequenceGeometry({
        steps: sequence.steps,
        getCardRect,
      })
    : null;

  return { cards, regions, edges, decompositionTree, sequencePath, membrane };
}
