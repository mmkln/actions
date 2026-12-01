export const SEQUENCE_CARD_SIZE = Object.freeze({
  done: Object.freeze({ width: 240, height: 104 }),
  current: Object.freeze({ width: 360, height: 150 }),
  next: Object.freeze({ width: 260, height: 120 }),
  upcoming: Object.freeze({ width: 220, height: 100 }),
  addStep: Object.freeze({ width: 170, height: 88 }),
});

export const SEQUENCE_CARD_CSS_VARIABLES = Object.freeze({
  '--sequence-current-width': `${SEQUENCE_CARD_SIZE.current.width}px`,
  '--sequence-current-height': `${SEQUENCE_CARD_SIZE.current.height}px`,
});

export function layoutSequence({
  steps,
  gap = 34,
  baseline = 220,
  cardSize = SEQUENCE_CARD_SIZE,
}) {
  const positions = new Map();
  const sizes = new Map();
  let x = 0;

  steps.forEach((step) => {
    const size = cardSize[step.state];
    positions.set(step.item.id, { x, y: baseline - size.height });
    sizes.set(step.item.id, size);
    x += size.width + gap;
  });

  const addStep = {
    x,
    y: baseline - cardSize.addStep.height,
    ...cardSize.addStep,
  };
  const currentStep = steps.find(({ state }) => state === 'current') ?? steps[0];
  const currentPosition = currentStep ? positions.get(currentStep.item.id) : null;
  const currentSize = currentStep ? sizes.get(currentStep.item.id) : null;
  const context = currentPosition && currentSize
    ? {
        x: currentPosition.x,
        y: currentPosition.y - 62,
        width: currentSize.width,
        height: 42,
      }
    : null;

  return Object.freeze({
    positions,
    sizes,
    addStep,
    context,
    bounds: Object.freeze({
      x: 0,
      y: context?.y ?? 0,
      width: addStep.x + addStep.width,
      height: baseline + 56 - (context?.y ?? 0),
    }),
  });
}
