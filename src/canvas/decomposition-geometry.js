const DEFAULT_CORNER_RADIUS = 18;

function branchPath(parentAnchor, childAnchor, branchY, maximumRadius) {
  const horizontalDistance = childAnchor.x - parentAnchor.x;
  if (horizontalDistance === 0) {
    return Object.freeze({
      start: parentAnchor,
      commands: Object.freeze([
        Object.freeze({ type: 'line', to: childAnchor }),
      ]),
    });
  }

  const direction = Math.sign(horizontalDistance);
  const radius = Math.min(
    maximumRadius,
    Math.abs(horizontalDistance) / 2,
    Math.max(0, branchY - parentAnchor.y) / 2,
    Math.max(0, childAnchor.y - branchY) / 2,
  );
  const commands = [
    {
      type: 'line',
      to: { x: parentAnchor.x, y: branchY - radius },
    },
    {
      type: 'quadratic',
      control: { x: parentAnchor.x, y: branchY },
      to: { x: parentAnchor.x + direction * radius, y: branchY },
    },
    {
      type: 'line',
      to: { x: childAnchor.x - direction * radius, y: branchY },
    },
    {
      type: 'quadratic',
      control: { x: childAnchor.x, y: branchY },
      to: { x: childAnchor.x, y: branchY + radius },
    },
    {
      type: 'line',
      to: childAnchor,
    },
  ].map(Object.freeze);

  return Object.freeze({
    start: parentAnchor,
    commands: Object.freeze(commands),
  });
}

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
  const paths = childAnchors.map((anchor) => (
    branchPath(parentAnchor, anchor, branchY, DEFAULT_CORNER_RADIUS)
  ));

  return Object.freeze({
    paths: Object.freeze(paths),
    points: Object.freeze([parentAnchor, ...childAnchors]),
  });
}
