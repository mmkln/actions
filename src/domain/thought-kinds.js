export const THOUGHT_KINDS = Object.freeze([
  'thought',
  'observation',
  'excerpt',
  'question',
  'hypothesis',
  'quote',
  'link',
  'research_result',
  'conclusion',
  'decision',
]);

const supportedKinds = new Set(THOUGHT_KINDS);

export function isThoughtKind(value) {
  return supportedKinds.has(value);
}

// Normalize presentation only; never rewrite the source resource's metadata.
export function normalizeThoughtKind(value) {
  return supportedKinds.has(value) ? value : 'thought';
}
