import { isThoughtKind } from '../../domain/thought-kinds.js';
import { thoughtCardPresentation } from '../../ui/thought-card-presentation.js';

const resources = {
  action: { shape: 'arrow', layout: 'action', material: 'coral' },
  motive: { shape: 'ellipse', layout: 'motive', material: 'teal', label: 'Мотив' },
  requirement: {
    shape: 'ticket', layout: 'ticket', material: 'rose', accent: 'rose',
    icon: 'requirement', label: 'Вимога',
  },
};

function thought(kind, layout, accent, label, shape = 'text') {
  const { icon, label: iconLabel } = thoughtCardPresentation(kind);
  return { shape, layout, accent, icon, iconLabel, label, material: shape === 'text' ? null : accent };
}

const thoughts = {
  thought: thought('thought', 'free', 'amber'),
  question: thought('question', 'free', 'amber'),
  observation: thought('observation', 'free', 'teal'),
  link: thought('link', 'source', 'lavender', 'Посилання'),
  excerpt: thought('excerpt', 'source', 'lavender', 'Уривок'),
  quote: thought('quote', 'source', 'lavender', 'Цитата'),
  hypothesis: thought('hypothesis', 'structured', 'blue', 'Гіпотеза', 'hexagon'),
  research_result: thought('research_result', 'structured', 'cyan', 'Результат', 'capsule'),
  conclusion: thought('conclusion', 'structured', 'lavender', 'Висновок', 'capsule'),
  decision: thought('decision', 'structured', 'mint', 'Рішення', 'capsule'),
};

export function resolveNodeAppearance(kind, knowledgeKind) {
  if (kind === 'thought') {
    const key = knowledgeKind ?? 'thought';
    return isThoughtKind(key) ? thoughts[key] : null;
  }
  return Object.hasOwn(resources, kind) ? resources[kind] : null;
}
