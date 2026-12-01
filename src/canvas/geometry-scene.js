import { getConnectionPathGeometry } from './connection-geometry.js';
import {
  attachVectorLabels,
  buildVectorRegion,
} from './vector-region-geometry.js';
import { buildDecompositionTreeGeometry } from './decomposition-geometry.js';
import { buildSequenceGeometry } from './sequence-geometry.js';

const EMPTY_VECTOR_WIDTH = 176;
const EMPTY_VECTOR_HEIGHT = 54;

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
  getVectorTitle,
  vectorKind = 'vector',
  decomposition = null,
  sequence = null,
}) {
  const safeItems = items ?? [];
  const cards = safeItems
    .filter(({ kind }) => kind !== vectorKind)
    .map((item) => {
      const rectangle = getCardRect(item.id);
      return rectangle
        ? { ...rectangle, kind: item.kind }
        : null;
    })
    .filter(Boolean);
  const regions = safeItems
    .filter(({ kind }) => kind === vectorKind)
    .map((vectorItem) => {
      const members = safeItems.filter((item) => (
        item.vector_item_id === vectorItem.id
      ));
      const memberRectangles = members
        .map(({ id }) => getCardRect(id))
        .filter(Boolean);
      const isEmpty = memberRectangles.length === 0;
      const rectangles = isEmpty
        ? [{
            id: vectorItem.id,
            x: vectorItem.x,
            y: vectorItem.y,
            width: EMPTY_VECTOR_WIDTH,
            height: EMPTY_VECTOR_HEIGHT,
          }]
        : memberRectangles;
      const title = getVectorTitle(vectorItem);

      return {
        vectorItemId: vectorItem.id,
        title,
        isEmpty,
        allMemberIds: isEmpty
          ? [vectorItem.id]
          : [vectorItem.id, ...members.map(({ id }) => id)],
        islands: attachVectorLabels(title, buildVectorRegion(rectangles)),
      };
    });

  const edges = (connections ?? [])
    .map((connection) => {
      const source = getCardRect(connection.sourceId);
      const target = getCardRect(connection.targetId);
      if (!source || !target) return null;

      return {
        ...connection,
        geometry: getConnectionPathGeometry(
          centeredCard(source),
          centeredCard(target),
        ),
      };
    })
    .filter(Boolean);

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

  return { cards, regions, edges, decompositionTree, sequencePath };
}
