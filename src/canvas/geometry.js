import {
  THOUGHT_CARD_LAYOUT,
  thoughtCardPresentation,
  thoughtCardContent,
} from '../ui/thought-card-presentation.js';

export { THOUGHT_CARD_LAYOUT } from '../ui/thought-card-presentation.js';

export const DEFAULT_CANVAS_CARD_GEOMETRY = Object.freeze({
  width: 280,
  height: 96,
});

export const EDITORIAL_CARD_LAYOUT = Object.freeze({
  minWidth: 180,
  maxWidth: 400,
  minHeight: 109,
  paddingInline: 25,
  paddingTop: 19,
  paddingBottom: 21,
  contentGap: 13,
  headerGap: 11,
  iconSize: 24,
  borderRadius: 17,
  maxLines: 4,
});

export const ACTION_CARD_LAYOUT = Object.freeze({
  minWidth: 190,
  maxWidth: 340,
  minHeight: 84,
  maxHeight: 96,
  paddingInline: 18,
  paddingTop: 13,
  paddingBottom: 14,
  headerHeight: 0,
  contentGap: 0,
  controlSize: 40,
  controlGap: 14,
  borderRadius: 15,
  maxLines: 2,
});

export const GAP_CARD_LAYOUT = Object.freeze({
  minWidth: 240,
  maxWidth: 320,
  minHeight: 128,
  paddingInline: 28,
  paddingTop: 20,
  paddingBottom: 22,
  headerHeight: 28,
  contentGap: 18,
  iconSize: 28,
  borderRadius: 18,
  maxLines: 3,
});

export const REQUIREMENT_CARD_LAYOUT = Object.freeze({
  minWidth: 250,
  maxWidth: 350,
  minHeight: 96,
  paddingInline: 26,
  paddingTop: 20,
  paddingBottom: 22,
  headerHeight: 14,
  contentGap: 10,
  controlSize: 28,
  controlGap: 16,
  borderRadius: 17,
  maxLines: 3,
});

export const EDITORIAL_CARD_CSS_VARIABLES = Object.freeze({
  '--editorial-card-min-width': `${EDITORIAL_CARD_LAYOUT.minWidth}px`,
  '--editorial-card-max-width': `${EDITORIAL_CARD_LAYOUT.maxWidth}px`,
  '--editorial-card-min-height': `${EDITORIAL_CARD_LAYOUT.minHeight}px`,
  '--editorial-card-padding-inline': `${EDITORIAL_CARD_LAYOUT.paddingInline}px`,
  '--editorial-card-padding-top': `${EDITORIAL_CARD_LAYOUT.paddingTop}px`,
  '--editorial-card-padding-bottom': `${EDITORIAL_CARD_LAYOUT.paddingBottom}px`,
  '--editorial-card-content-gap': `${EDITORIAL_CARD_LAYOUT.contentGap}px`,
  '--editorial-card-header-gap': `${EDITORIAL_CARD_LAYOUT.headerGap}px`,
  '--editorial-card-icon-size': `${EDITORIAL_CARD_LAYOUT.iconSize}px`,
  '--editorial-card-radius': `${EDITORIAL_CARD_LAYOUT.borderRadius}px`,
  '--editorial-card-content-width': `${
    EDITORIAL_CARD_LAYOUT.maxWidth - (EDITORIAL_CARD_LAYOUT.paddingInline * 2)
  }px`,
  '--action-card-min-width': `${ACTION_CARD_LAYOUT.minWidth}px`,
  '--action-card-max-width': `${ACTION_CARD_LAYOUT.maxWidth}px`,
  '--action-card-min-height': `${ACTION_CARD_LAYOUT.minHeight}px`,
  '--action-card-padding-inline': `${ACTION_CARD_LAYOUT.paddingInline}px`,
  '--action-card-padding-top': `${ACTION_CARD_LAYOUT.paddingTop}px`,
  '--action-card-padding-bottom': `${ACTION_CARD_LAYOUT.paddingBottom}px`,
  '--action-card-content-gap': `${ACTION_CARD_LAYOUT.contentGap}px`,
  '--action-card-control-size': `${ACTION_CARD_LAYOUT.controlSize}px`,
  '--action-card-control-gap': `${ACTION_CARD_LAYOUT.controlGap}px`,
  '--action-card-radius': `${ACTION_CARD_LAYOUT.borderRadius}px`,
  '--action-card-content-width': `${
    ACTION_CARD_LAYOUT.maxWidth
    - (ACTION_CARD_LAYOUT.paddingInline * 2)
    - ACTION_CARD_LAYOUT.controlSize
    - ACTION_CARD_LAYOUT.controlGap
  }px`,
});

export const THOUGHT_CARD_CSS_VARIABLES = Object.freeze({
  '--thought-card-min-width': `${THOUGHT_CARD_LAYOUT.minWidth}px`,
  '--thought-card-max-width': `${THOUGHT_CARD_LAYOUT.maxWidth}px`,
  '--thought-card-min-height': `${THOUGHT_CARD_LAYOUT.minHeight}px`,
  '--thought-card-padding-inline': `${THOUGHT_CARD_LAYOUT.paddingInline}px`,
  '--thought-card-padding-top': `${THOUGHT_CARD_LAYOUT.paddingTop}px`,
  '--thought-card-padding-bottom': `${THOUGHT_CARD_LAYOUT.paddingBottom}px`,
  '--thought-card-icon-size': `${THOUGHT_CARD_LAYOUT.iconSize}px`,
  '--thought-card-column-gap': `${THOUGHT_CARD_LAYOUT.columnGap}px`,
  '--thought-card-font-size': `${THOUGHT_CARD_LAYOUT.fontSize}px`,
  '--thought-card-line-height': `${THOUGHT_CARD_LAYOUT.lineHeight}px`,
  '--thought-card-max-lines': String(THOUGHT_CARD_LAYOUT.maxLines),
  '--thought-card-border-width': `${THOUGHT_CARD_LAYOUT.borderWidth}px`,
  '--thought-card-radius': `${THOUGHT_CARD_LAYOUT.borderRadius}px`,
  '--thought-card-link-domain-size': `${THOUGHT_CARD_LAYOUT.linkDomainFontSize}px`,
  '--thought-card-link-domain-height': `${THOUGHT_CARD_LAYOUT.linkDomainLineHeight}px`,
  '--thought-card-link-domain-gap': `${THOUGHT_CARD_LAYOUT.linkDomainGap}px`,
  '--thought-card-link-action-inset': `${THOUGHT_CARD_LAYOUT.linkActionInset}px`,
  '--thought-card-content-width': `${
    THOUGHT_CARD_LAYOUT.maxWidth - (THOUGHT_CARD_LAYOUT.paddingInline * 2)
    - THOUGHT_CARD_LAYOUT.borderWidth * 2 - THOUGHT_CARD_LAYOUT.iconSize
    - THOUGHT_CARD_LAYOUT.columnGap
  }px`,
});

export const GAP_CARD_CSS_VARIABLES = Object.freeze({
  '--gap-card-min-width': `${GAP_CARD_LAYOUT.minWidth}px`,
  '--gap-card-max-width': `${GAP_CARD_LAYOUT.maxWidth}px`,
  '--gap-card-min-height': `${GAP_CARD_LAYOUT.minHeight}px`,
  '--gap-card-padding-inline': `${GAP_CARD_LAYOUT.paddingInline}px`,
  '--gap-card-padding-top': `${GAP_CARD_LAYOUT.paddingTop}px`,
  '--gap-card-padding-bottom': `${GAP_CARD_LAYOUT.paddingBottom}px`,
  '--gap-card-content-gap': `${GAP_CARD_LAYOUT.contentGap}px`,
  '--gap-card-icon-size': `${GAP_CARD_LAYOUT.iconSize}px`,
  '--gap-card-radius': `${GAP_CARD_LAYOUT.borderRadius}px`,
  '--gap-card-content-width': `${
    GAP_CARD_LAYOUT.maxWidth - (GAP_CARD_LAYOUT.paddingInline * 2)
  }px`,
});

export const REQUIREMENT_CARD_CSS_VARIABLES = Object.freeze({
  '--requirement-card-min-width': `${REQUIREMENT_CARD_LAYOUT.minWidth}px`,
  '--requirement-card-max-width': `${REQUIREMENT_CARD_LAYOUT.maxWidth}px`,
  '--requirement-card-min-height': `${REQUIREMENT_CARD_LAYOUT.minHeight}px`,
  '--requirement-card-padding-inline': `${REQUIREMENT_CARD_LAYOUT.paddingInline}px`,
  '--requirement-card-padding-top': `${REQUIREMENT_CARD_LAYOUT.paddingTop}px`,
  '--requirement-card-padding-bottom': `${REQUIREMENT_CARD_LAYOUT.paddingBottom}px`,
  '--requirement-card-icon-size': `${REQUIREMENT_CARD_LAYOUT.controlSize}px`,
  '--requirement-card-column-gap': `${REQUIREMENT_CARD_LAYOUT.controlGap}px`,
  '--requirement-card-content-gap': `${REQUIREMENT_CARD_LAYOUT.contentGap}px`,
  '--requirement-card-radius': `${REQUIREMENT_CARD_LAYOUT.borderRadius}px`,
  '--requirement-card-content-width': `${
    REQUIREMENT_CARD_LAYOUT.maxWidth
    - (REQUIREMENT_CARD_LAYOUT.paddingInline * 2)
    - REQUIREMENT_CARD_LAYOUT.controlSize
    - REQUIREMENT_CARD_LAYOUT.controlGap
  }px`,
});

export const CANVAS_CARD_CSS_VARIABLES = Object.freeze({
  ...EDITORIAL_CARD_CSS_VARIABLES,
  ...THOUGHT_CARD_CSS_VARIABLES,
  ...GAP_CARD_CSS_VARIABLES,
  ...REQUIREMENT_CARD_CSS_VARIABLES,
});

export const CANVAS_CARD_GEOMETRY = Object.freeze({
  action: Object.freeze({
    width: ACTION_CARD_LAYOUT.maxWidth,
    height: ACTION_CARD_LAYOUT.maxHeight,
  }),
  thought: Object.freeze({
    width: THOUGHT_CARD_LAYOUT.maxWidth,
    height: THOUGHT_CARD_LAYOUT.paddingTop + THOUGHT_CARD_LAYOUT.paddingBottom
      + THOUGHT_CARD_LAYOUT.borderWidth * 2
      + THOUGHT_CARD_LAYOUT.lineHeight * THOUGHT_CARD_LAYOUT.maxLines
      + Math.max(
        thoughtCardPresentation('research_result').markerHeight
          + thoughtCardPresentation('research_result').markerGap,
        THOUGHT_CARD_LAYOUT.linkDomainLineHeight + THOUGHT_CARD_LAYOUT.linkDomainGap,
      ),
  }),
  achievement: Object.freeze({ width: EDITORIAL_CARD_LAYOUT.maxWidth, height: 192 }),
  task: Object.freeze({ width: EDITORIAL_CARD_LAYOUT.maxWidth, height: 192 }),
  requirement: Object.freeze({ width: REQUIREMENT_CARD_LAYOUT.maxWidth, height: 153 }),
  gap: Object.freeze({ width: GAP_CARD_LAYOUT.maxWidth, height: 175 }),
});

export const CANVAS_CARD_WIDTH = DEFAULT_CANVAS_CARD_GEOMETRY.width;
export const CANVAS_CARD_HEIGHT = DEFAULT_CANVAS_CARD_GEOMETRY.height;
export const CANVAS_CARD_GAP = 24;
export const CANVAS_INSERTION_GAP = 8;

const CONTENT_DRIVEN_CARD_GEOMETRY = Object.freeze({
  action: Object.freeze({
    characterWidth: 10.6,
    lineHeight: 24,
    layout: ACTION_CARD_LAYOUT,
  }),
  achievement: Object.freeze({
    characterWidth: 12,
    lineHeight: 26 * 1.08,
  }),
  task: Object.freeze({
    characterWidth: 12,
    lineHeight: 26 * 1.08,
  }),
  requirement: Object.freeze({
    characterWidth: 12,
    lineHeight: 24 * 1.2,
    layout: REQUIREMENT_CARD_LAYOUT,
  }),
  gap: Object.freeze({
    characterWidth: 12,
    lineHeight: 24 * 1.2,
    layout: GAP_CARD_LAYOUT,
  }),
});

function contentDrivenCardGeometry(kind, title) {
  if (title === undefined) return CANVAS_CARD_GEOMETRY[kind];

  const config = CONTENT_DRIVEN_CARD_GEOMETRY[kind];
  const layout = config.layout ?? EDITORIAL_CARD_LAYOUT;
  const measuredTitle = String(title).trim();
  const characterCount = Array.from(measuredTitle).length;
  const estimatedTextWidth = Math.max(
    96,
    characterCount * config.characterWidth,
  );
  const horizontalPadding = layout.paddingInline * 2;
  const controlWidth = layout.controlSize
    ? layout.controlSize + layout.controlGap
    : 0;
  const fixedWidth = horizontalPadding + controlWidth;
  const maximumContentWidth = (
    layout.maxWidth - fixedWidth
  );
  const contentWidth = Math.min(maximumContentWidth, estimatedTextWidth);
  const width = Math.ceil(Math.max(
    layout.minWidth,
    contentWidth + fixedWidth,
  ));
  const availableTextWidth = Math.max(1, width - fixedWidth);
  const lineCount = Math.min(
    layout.maxLines,
    Math.max(1, Math.ceil(
      estimatedTextWidth / availableTextWidth,
    )),
  );
  const headerHeight = layout.headerHeight ?? layout.iconSize;
  const baseHeight = (
    layout.paddingTop
    + headerHeight
    + layout.contentGap
    + layout.paddingBottom
  );

  return {
    width,
    height: Math.max(
      layout.minHeight,
      Math.ceil(baseHeight + (lineCount * config.lineHeight)),
    ),
  };
}

function thoughtCardGeometry(title, knowledgeKind, link) {
  if (title === undefined) return CANVAS_CARD_GEOMETRY.thought;
  const layout = THOUGHT_CARD_LAYOUT;
  const presentation = thoughtCardPresentation(knowledgeKind);
  const content = thoughtCardContent(title, presentation.kind, link);
  const text = content.text;
  const textLines = text.split(/\r?\n/);
  const estimatedTextWidth = Math.max(96, ...textLines.map(
    (line) => Array.from(line).length * presentation.characterWidth,
  ));
  const fixedWidth = layout.paddingInline * 2 + layout.borderWidth * 2
    + layout.iconSize + layout.columnGap + presentation.contentInset
    + (content.link ? layout.linkActionInset : 0);
  const width = Math.ceil(Math.min(layout.maxWidth, Math.max(
    layout.minWidth, estimatedTextWidth + fixedWidth,
  )));
  const lineCount = Math.min(layout.maxLines, textLines.reduce(
    (count, line) => count + Math.max(1, Math.ceil(
      Array.from(line).length * presentation.characterWidth / (width - fixedWidth),
    )), 0,
  ));
  return {
    width,
    height: Math.max(layout.minHeight, layout.paddingTop + layout.paddingBottom
      + layout.borderWidth * 2 + Math.max(layout.iconSize,
        lineCount * layout.lineHeight + presentation.markerHeight + presentation.markerGap
        + (content.link ? layout.linkDomainLineHeight + layout.linkDomainGap : 0))),
  };
}

export function canvasCardGeometry(kind, title, { knowledgeKind = 'thought', link = null } = {}) {
  if (kind === 'thought') return thoughtCardGeometry(title, knowledgeKind, link);
  if (kind in CONTENT_DRIVEN_CARD_GEOMETRY) {
    return contentDrivenCardGeometry(kind, title);
  }
  return DEFAULT_CANVAS_CARD_GEOMETRY;
}

