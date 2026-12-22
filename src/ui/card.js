import { connectionHandlesView } from './connection-controls.js';
import { CARD_TYPE_CONFIG, isCardType } from '../domain/card-types.js';
import {
  cardLoadingAttributes,
  cardSkeletonView,
  escapeHtml,
} from './card-primitives.js';
import { icon } from './icons.js';
import { thoughtCardView } from './thought-card.js';
import { membraneNodeView } from './membrane-node.js';

function cardTitleView({
  tag = 'p',
  className = '',
  title,
  loading,
}) {
  if (loading) return cardSkeletonView();

  const classAttribute = className ? ` class="${className}"` : '';
  const content = escapeHtml(title);
  return `<${tag}${classAttribute}>${content}</${tag}>`;
}

function achievementArticleView({ title, config, loading }) {
  return `
    <article class="canvas-card canvas-card--achievement" data-card-type="achievement"${cardLoadingAttributes(loading)}>
      <header class="achievement-card__header">
        <span class="achievement-card__icon" aria-hidden="true">${icon(config.icon)}</span>
        <span class="achievement-card__label">${escapeHtml(config.label)}</span>
      </header>
      ${cardTitleView({
        className: 'achievement-card__title',
        title,
        loading,
      })}
    </article>
  `;
}

function taskArticleView({ title, config, loading }) {
  return `
    <article class="canvas-card canvas-card--task" data-card-type="task"${cardLoadingAttributes(loading)}>
      <header class="task-card__header">
        <span class="task-card__icon" aria-hidden="true">${icon(config.icon)}</span>
        <span class="task-card__label">${escapeHtml(config.label)}</span>
      </header>
      ${cardTitleView({
        className: 'task-card__title',
        title,
        loading,
      })}
    </article>
  `;
}

function requirementArticleView({ title, config, loading }) {
  return `
    <article class="canvas-card canvas-card--requirement" data-card-type="requirement"${cardLoadingAttributes(loading)}>
      <span class="requirement-card__icon" aria-hidden="true">${icon(config.icon)}</span>
      <div class="requirement-card__content">
        <span class="requirement-card__label">${escapeHtml(config.label)}</span>
        ${cardTitleView({
          className: 'requirement-card__title',
          title,
          loading,
        })}
      </div>
    </article>
  `;
}

function gapArticleView({ title, config, loading }) {
  return `
    <article class="canvas-card canvas-card--gap" data-card-type="gap"${cardLoadingAttributes(loading)}>
      <header class="gap-card__header">
        <span class="gap-card__icon" aria-hidden="true"></span>
        <span class="gap-card__label">${escapeHtml(config.label)}</span>
      </header>
      ${cardTitleView({
        className: 'gap-card__title',
        title,
        loading,
      })}
    </article>
  `;
}

function actionArticleView({ title, loading, canOpen }) {
  return `
    <article class="canvas-card canvas-card--action" data-card-type="action"${cardLoadingAttributes(loading)}>
      <div class="action-card__content">
        ${cardTitleView({
          className: 'action-card__title',
          title,
          loading,
        })}
      </div>
      <button
        class="action-card__open"
        type="button"
        aria-label="Open action"
        data-card-open
        ${canOpen ? '' : 'disabled'}
      >
        ${icon('chevronRight')}
      </button>
    </article>
  `;
}

function regularArticleView({ type, title, config, loading }) {
  return `
    <article class="canvas-card canvas-card--${type}" data-card-type="${type}"${cardLoadingAttributes(loading)}>
      <div class="canvas-card__icon">${icon(config.icon)}</div>
      <div class="canvas-card__body">
        ${cardTitleView({ title, loading })}
      </div>
    </article>
  `;
}

function cardControlsView(showOpen, type) {
  const openLabel = type === 'requirement' ? 'Open requirements map' : 'Open action';
  return `
    <div class="card-controls">
      ${showOpen ? `<button class="membrane-open" type="button" aria-label="${openLabel}" title="${openLabel}" data-card-open>
        ${icon('chevronRight')}
      </button>` : ''}
      ${connectionHandlesView()}
      <button type="button" class="card-resize-handle" data-resize-handle
        title="Drag to resize. Double-click to fit content."
        aria-label="Resize card" aria-description="Use arrow keys to resize. Press Enter to reset.">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 13L13 3M8 13L13 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      </button>
      <button class="canvas-card-remove" type="button" title="Remove from this Board" aria-label="Remove from this Board">
        ${icon('minus')}
      </button>
    </div>
  `;
}

export function cardView({
  type,
  title,
  knowledgeKind = 'thought',
  link = null,
  loading = false,
  canOpen = false,
  controls = true,
  appearance = null,
}) {
  if (!isCardType(type)) {
    throw new TypeError(`Unsupported card type: ${type}`);
  }

  const config = CARD_TYPE_CONFIG[type];
  const articleView = {
    action: actionArticleView,
    thought: thoughtCardView,
    achievement: achievementArticleView,
    task: taskArticleView,
    requirement: requirementArticleView,
    gap: gapArticleView,
  }[type] ?? regularArticleView;
  const article = appearance
    ? membraneNodeView({ type, title, knowledgeKind, link, appearance, loading })
    : articleView({ type, title, knowledgeKind, link, config, loading, canOpen });

  return `${article}${controls ? cardControlsView(appearance && canOpen, type) : ''}`;
}

