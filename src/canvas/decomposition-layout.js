export const DECOMPOSITION_CARD_SIZE = Object.freeze({
  root: Object.freeze({ width: 500, height: 140 }),
  step: Object.freeze({ width: 240, height: 114 }),
  addStep: Object.freeze({ width: 214, height: 114 }),
});

export const DECOMPOSITION_CARD_CSS_VARIABLES = Object.freeze({
  '--decomposition-root-width': `${DECOMPOSITION_CARD_SIZE.root.width}px`,
  '--decomposition-root-height': `${DECOMPOSITION_CARD_SIZE.root.height}px`,
  '--decomposition-step-width': `${DECOMPOSITION_CARD_SIZE.step.width}px`,
  '--decomposition-step-height': `${DECOMPOSITION_CARD_SIZE.step.height}px`,
  '--decomposition-add-step-width': `${DECOMPOSITION_CARD_SIZE.addStep.width}px`,
  '--decomposition-add-step-height': `${DECOMPOSITION_CARD_SIZE.addStep.height}px`,
});

export const DECOMPOSITION_LAYOUT = Object.freeze({
  childGap: 18,
  levelGap: 148,
});

export function layoutDecomposition({
  root,
  children,
  includeAddStep = true,
  layout = DECOMPOSITION_LAYOUT,
  cardSize = DECOMPOSITION_CARD_SIZE,
}) {
  const rootSize = cardSize.root;
  const entries = children.map((item) => ({ item, size: cardSize.step }));
  if (includeAddStep) {
    entries.push({
      item: null,
      size: cardSize.addStep,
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
