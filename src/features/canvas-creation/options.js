import { CARD_TYPE_CONFIG, CARD_TYPES, CREATABLE_CARD_TYPES } from '../../domain/card-types.js';
import { THOUGHT_KINDS } from '../../domain/thought-kinds.js';
import { thoughtCardPresentation } from '../../ui/thought-card-presentation.js';

const { ACTION, THOUGHT, MOTIVE, TASK, ACHIEVEMENT, REQUIREMENT, GAP, VECTOR } = CARD_TYPES;
const order = [ACTION, THOUGHT, MOTIVE, TASK, ACHIEVEMENT, REQUIREMENT, GAP, VECTOR];

export function creationChoices(anchor, thoughts) {
  if (thoughts) {
    return THOUGHT_KINDS.map(knowledgeKind => {
      const { label, icon } = thoughtCardPresentation(knowledgeKind);
      return { kind: THOUGHT, knowledgeKind, icon, label };
    });
  }
  const choices = order
    .filter(kind => CREATABLE_CARD_TYPES.includes(kind))
    .filter(kind => kind !== VECTOR || !(anchor.sourceItemId || anchor.vectorItemId))
    .map(kind => ({
      kind,
      label: CARD_TYPE_CONFIG[kind].label,
      icon: kind === THOUGHT ? 'lightbulb' : CARD_TYPE_CONFIG[kind].icon,
      submenu: kind === THOUGHT,
      divider: kind === ACHIEVEMENT,
    }));
  choices.push({ label: 'Add existing…', icon: 'search', divider: true });
  return choices;
}

export function menuTitle({ vectorTitle, sourceItemId }) {
  if (sourceItemId) return vectorTitle ? 'Create related in ' + vectorTitle : 'Create related';
  return vectorTitle ? 'Create in ' + vectorTitle : 'Create here';
}
