export const DECOMPOSITION_LAYOUT = Object.freeze({
  childGap: 28,
  levelGap: 150,
  addStepWidth: 176,
  addStepHeight: 72,
});

export function layoutDecomposition({
  root,
  children,
  getSize,
  includeAddStep = true,
  layout = DECOMPOSITION_LAYOUT,
}) {
  const rootSize = getSize(root);
  const entries = children.map((item) => ({ item, size: getSize(item) }));
  if (includeAddStep) {
    entries.push({
      item: null,
      size: { width: layout.addStepWidth, height: layout.addStepHeight },
    });
  }
  const totalChildrenWidth = entries.reduce(
    (total, { size }) => total + size.width,
    Math.max(0, entries.length - 1) * layout.childGap,
  );
  const contentWidth = Math.max(rootSize.width, totalChildrenWidth);
  const positions = new Map();
  const rootX = (contentWidth - rootSize.width) / 2;
  positions.set(root.id, { x: rootX, y: 0 });

  let x = (contentWidth - totalChildrenWidth) / 2;
  const childY = rootSize.height + layout.levelGap;
  let addStep = null;
  entries.forEach(({ item, size }) => {
    const position = { x, y: childY, ...size };
    if (item) positions.set(item.id, { x, y: childY });
    else addStep = position;
    x += size.width + layout.childGap;
  });

  const childHeight = Math.max(0, ...entries.map(({ size }) => size.height));
  return Object.freeze({
    positions,
    addStep,
    bounds: Object.freeze({
      x: 0,
      y: 0,
      width: contentWidth,
      height: childY + childHeight,
    }),
  });
}
