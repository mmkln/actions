import { normalizeThoughtKind } from '../../domain/thought-kinds.js';
import { thoughtCardPresentation } from '../../ui/thought-card-presentation.js';

const appearances = {
  action: { shape: 'arrow', material: 'coral' },
  motive: { shape: 'ellipse', material: 'teal', label: 'Мотив' },
  question: { shape: 'text', material: null, icon: thoughtCardPresentation('question').icon },
  hypothesis: {
    shape: 'hexagon', material: 'blue', label: 'Гіпотеза',
    icon: thoughtCardPresentation('hypothesis').icon,
  },
};

// All other kinds keep their existing views (including external links).
export function resolveNodeAppearance(kind, knowledgeKind) {
  const key = kind === 'thought' ? normalizeThoughtKind(knowledgeKind) : kind;
  return Object.hasOwn(appearances, key) ? appearances[key] : null;
}
