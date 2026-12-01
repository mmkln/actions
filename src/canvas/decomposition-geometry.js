export function buildDecompositionTreeGeometry({ root, children }) {
  if (!root || !children?.length) return null;
  const parentAnchor = {
    x: root.x + root.width / 2,
    y: root.y + root.height,
  };
  const childAnchors = children.map((child) => ({
    x: child.x + child.width / 2,
    y: child.y,
  }));
  const branchY = parentAnchor.y + (
    Math.min(...childAnchors.map(({ y }) => y)) - parentAnchor.y
  ) * 0.58;
  const segments = [
    { from: parentAnchor, to: { x: parentAnchor.x, y: branchY } },
    {
      from: { x: Math.min(...childAnchors.map(({ x }) => x)), y: branchY },
      to: { x: Math.max(...childAnchors.map(({ x }) => x)), y: branchY },
    },
    ...childAnchors.map((anchor) => ({
      from: { x: anchor.x, y: branchY },
      to: anchor,
    })),
  ];
  return Object.freeze({
    segments: Object.freeze(segments),
    points: Object.freeze([parentAnchor, ...childAnchors]),
  });
}
