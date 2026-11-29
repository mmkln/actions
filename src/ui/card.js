import { CARD_TYPE_CONFIG, isCardType } from '../domain/card-types.js';
import { icon } from './icons.js';

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function cardSkeletonView() {
  return `
    <span class="card-skeleton" aria-hidden="true">
      <span class="card-skeleton__line"></span>
      <span class="card-skeleton__line is-short"></span>
    </span>
  `;
}

function cardTitleView({
  tag = 'p',
  className = '',
  title,
  loading,
  quoted = false,
}) {
  if (loading) return cardSkeletonView();

  const classAttribute = className ? ` class="${className}"` : '';
  const content = escapeHtml(title);
  const text = quoted ? `“${content}”` : content;

  return `<${tag}${classAttribute}>${text}</${tag}>`;
}

function cardLoadingAttributes(loading) {
  return loading ? ' data-loading="true" aria-busy="true"' : '';
}

function thoughtArticleView({ title, config, loading }) {
  return `
    <article class="canvas-card canvas-card--thought" data-card-type="thought"${cardLoadingAttributes(loading)}>
      <header class="thought-card__header">
        <span class="thought-card__icon" aria-hidden="true">${icon(config.icon)}</span>
        <span class="thought-card__label">${escapeHtml(config.label)}</span>
      </header>
      ${cardTitleView({
        tag: 'blockquote',
        className: 'thought-card__quote',
        title,
        loading,
        quoted: true,
      })}
    </article>
  `;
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

function actionArticleView({ title, config, loading, canOpen }) {
  return `
    <article class="canvas-card canvas-card--action" data-card-type="action"${cardLoadingAttributes(loading)}>
      <div class="action-card__content">
        <span class="action-card__label">${escapeHtml(config.label)}</span>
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

function cardControlsView() {
  return `
    <button class="connection-button connection-action-button" type="button"></button>
    <button class="canvas-card-remove" type="button" title="Remove from this Board" aria-label="Remove from this Board">
      ${icon('minus')}
    </button>
  `;
}

export function cardView({ type, title, loading = false, canOpen = false }) {
  if (!isCardType(type)) {
    throw new TypeError(`Unsupported card type: ${type}`);
  }

  const config = CARD_TYPE_CONFIG[type];
  const articleView = {
    action: actionArticleView,
    thought: thoughtArticleView,
    achievement: achievementArticleView,
    task: taskArticleView,
    requirement: requirementArticleView,
    gap: gapArticleView,
  }[type] ?? regularArticleView;
  const article = articleView({ type, title, config, loading, canOpen });

  return `${article}${cardControlsView()}`;
}

