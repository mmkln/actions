export function buildSequenceGeometry({ steps, getCardRect }) {
  const nodes = (steps ?? [])
    .map((step) => {
      const rect = getCardRect(step.item.id);
      if (!rect) return null;
      return Object.freeze({
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height + 28,
        state: step.state,
      });
    })
    .filter(Boolean);
  const segments = nodes.slice(0, -1).map((start, index) => {
    const end = nodes[index + 1];
    const distance = end.x - start.x;
    return Object.freeze({
      start,
      end,
      state: start.state,
      control1: Object.freeze({
        x: start.x + distance * 0.38,
        y: start.y + 18,
      }),
      control2: Object.freeze({
        x: end.x - distance * 0.38,
        y: end.y - 8,
      }),
    });
  });

  return Object.freeze({
    nodes: Object.freeze(nodes),
    segments: Object.freeze(segments),
  });
}
