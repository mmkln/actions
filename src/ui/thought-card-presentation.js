import { CARD_TYPE_CONFIG, CARD_TYPES } from '../domain/card-types.js';
import { normalizeThoughtKind } from '../domain/thought-kinds.js';
import { resourceLink } from '../domain/resource-link.js';

// Shared by the DOM renderer and pre-render canvas geometry estimates.
export const THOUGHT_CARD_LAYOUT = Object.freeze({
  minWidth: 180,
  maxWidth: 400,
  minHeight: 72,
  paddingInline: 20,
  paddingTop: 18,
  paddingBottom: 19,
  borderWidth: 1,
  borderRadius: 16,
  iconSize: 24,
  columnGap: 14,
  fontSize: 20,
  lineHeight: 26,
  maxLines: 4,
  linkDomainFontSize: 13,
  linkDomainLineHeight: 18,
  linkDomainGap: 6,
  linkActionInset: 18,
});

const SERIF = '"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif';
const SANS = 'Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const variants = Object.freeze({
  thought: { label: 'Thought', icon: CARD_TYPE_CONFIG[CARD_TYPES.THOUGHT].icon, fontFamily: SERIF },
  observation: { label: 'Observation', icon: 'eye' },
  excerpt: { label: 'Text excerpt', icon: 'document', fontFamily: SERIF, contentInset: 18 },
  question: { label: 'Question', icon: 'question', fontWeight: 600 },
  hypothesis: { label: 'Hypothesis', icon: 'flask' },
  quote: { label: 'Quote', icon: 'quote', fontFamily: SERIF, fontStyle: 'italic' },
  link: { label: 'Link', icon: 'link', contentInset: 18 },
  research_result: { label: 'Research result', icon: 'chart', fontWeight: 600, contentInset: 18, markerHeight: 2, markerGap: 8 },
  conclusion: { label: 'Conclusion', icon: 'fileCheck', fontWeight: 600 },
  decision: { label: 'Decision', icon: 'signpost', fontWeight: 600 },
});

export function thoughtCardPresentation(value) {
  const kind = normalizeThoughtKind(value);
  const variant = variants[kind];
  return {
    kind,
    fontFamily: SANS,
    fontStyle: 'normal',
    fontWeight: 400,
    contentInset: 0,
    markerHeight: 0,
    markerGap: 0,
    characterWidth: variant.fontFamily === SERIF ? 10.4 : 10.6,
    ...variant,
  };
}

export function thoughtCardContent(title, knowledgeKind, link) {
  const resolvedLink = normalizeThoughtKind(knowledgeKind) === 'link' ? resourceLink(link) : null;
  return {
    text: thoughtCardText(title || resolvedLink?.title || '', knowledgeKind),
    link: resolvedLink,
  };
}

export function thoughtCardText(title, knowledgeKind) {
  const text = String(title ?? '').trim();
  if (normalizeThoughtKind(knowledgeKind) !== 'quote' || !text) return text;
  const alreadyQuoted = [['“', '”'], ['«', '»'], ['„', '“'], ['"', '"'], ['‘', '’']]
    .some(([open, close]) => text.length > 1 && text.startsWith(open) && text.endsWith(close));
  return alreadyQuoted ? text : `“${text}”`;
}

export function thoughtCardStyle(presentation) {
  return Object.entries({
    '--thought-card-font-family': presentation.fontFamily,
    '--thought-card-font-style': presentation.fontStyle,
    '--thought-card-font-weight': presentation.fontWeight,
    '--thought-card-content-inset': `${presentation.contentInset}px`,
    '--thought-card-marker-height': `${presentation.markerHeight}px`,
    '--thought-card-marker-gap': `${presentation.markerGap}px`,
  }).map(([name, value]) => `${name}: ${value}`).join('; ');
}
