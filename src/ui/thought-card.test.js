import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Window } from 'happy-dom';

import { THOUGHT_KINDS, normalizeThoughtKind } from '../domain/thought-kinds.js';
import { CANVAS_CARD_CSS_VARIABLES } from '../canvas/geometry.js';
import { cardView } from './card.js';
import { thoughtCardPresentation, thoughtCardText } from './thought-card-presentation.js';

function render(t, knowledgeKind, { title = 'Показати цінність раніше', ...options } = {}) {
  const browser = new Window();
  t.after(() => browser.close());
  const wrapper = browser.document.createElement('div');
  wrapper.className = 'canvas-card-position';
  wrapper.dataset.cardType = 'thought';
  wrapper.dataset.knowledgeKind = normalizeThoughtKind(knowledgeKind);
  wrapper.innerHTML = cardView({ type: 'thought', knowledgeKind, title, ...options });
  browser.document.body.append(wrapper);
  return { browser, wrapper, article: wrapper.querySelector('article') };
}

test('normalizes missing and unknown source subtypes for presentation only', () => {
  for (const value of [undefined, null, '', 'future_kind', '__proto__', '<script>']) {
    assert.equal(normalizeThoughtKind(value), 'thought');
  }
  for (const kind of THOUGHT_KINDS) assert.equal(normalizeThoughtKind(kind), kind);
});

test('quotes only quotations and does not add a second pair of quotation marks', () => {
  assert.equal(thoughtCardText('Evidence', 'thought'), 'Evidence');
  assert.equal(thoughtCardText('Evidence', 'quote'), '“Evidence”');
  for (const title of ['“Evidence”', '«Evidence»', '„Evidence“', '"Evidence"', '‘Evidence’', '']) {
    assert.equal(thoughtCardText(title, 'quote'), title);
  }
});

for (const kind of THOUGHT_KINDS) {
  test(`renders ${kind} with its own icon, typography and unchanged card controls`, (t) => {
    const { article, wrapper } = render(t, kind);
    const presentation = thoughtCardPresentation(kind);
    assert.equal(article.dataset.cardType, 'thought');
    assert.equal(article.dataset.knowledgeKind, kind);
    assert.equal(article.querySelector('[role="img"]').getAttribute('aria-label'), presentation.label);
    assert.ok(article.querySelector('.thought-card__icon svg'));
    assert.equal(article.querySelector('.thought-card__text').tagName, kind === 'quote' ? 'BLOCKQUOTE' : 'P');
    assert.equal(article.querySelector('.thought-card__text').textContent,
      kind === 'quote' ? '“Показати цінність раніше”' : 'Показати цінність раніше');
    assert.equal(article.style.getPropertyValue('--thought-card-font-weight'), String(presentation.fontWeight));
    assert.equal(article.style.getPropertyValue('--thought-card-font-style'), presentation.fontStyle);
    assert.equal(article.querySelector('header'), null);
    assert.equal(wrapper.querySelectorAll('.connection-action-button').length, 1);
    assert.equal(wrapper.querySelectorAll('.canvas-card-remove').length, 1);
  });
}

test('all eight subtypes have distinct icons', (t) => {
  const icons = THOUGHT_KINDS.map((kind) => render(t, kind).article.querySelector('svg').innerHTML);
  assert.equal(new Set(icons).size, 8);
});

test('untrusted content and subtype names cannot inject markup or style', (t) => {
  const title = '<img src=x onerror=alert(1)> & "text"';
  const { article } = render(t, '"><script>alert(1)</script>', { title });
  assert.equal(article.dataset.knowledgeKind, 'thought');
  assert.equal(article.querySelector('.thought-card__text').textContent, title);
  assert.equal(article.querySelector('img, script'), null);
});

test('a link subtype does not invent an external URL or clickable navigation', (t) => {
  const { article } = render(t, 'link');
  assert.equal(article.querySelector('a, button'), null);
  assert.doesNotMatch(article.innerHTML, /example\.com|target=|external-link/);
});

test('loading any subtype keeps the existing skeleton contract', (t) => {
  for (const kind of THOUGHT_KINDS) {
    const { article } = render(t, kind, { title: 'Private placeholder', loading: true });
    assert.equal(article.getAttribute('aria-busy'), 'true');
    assert.ok(article.querySelector('.card-skeleton'));
    assert.equal(article.querySelector('p, blockquote'), null);
    assert.doesNotMatch(article.innerHTML, /Private placeholder/);
  }
});

for (const theme of ['light', 'dark']) {
  test(`${theme} theme applies subtype borders and matte surfaces without typography overrides`, (t) => {
    for (const kind of THOUGHT_KINDS) {
      const { browser, article, wrapper } = render(t, kind);
      const { document } = browser;
      document.documentElement.dataset.theme = theme;
      const style = document.createElement('style');
      style.textContent = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
      document.head.append(style);
      for (const [name, value] of Object.entries(CANVAS_CARD_CSS_VARIABLES)) wrapper.style.setProperty(name, value);
      const computed = browser.getComputedStyle(article);
      const textStyle = browser.getComputedStyle(article.querySelector('.thought-card__text'));
      assert.ok(['none', 'initial'].includes(computed.backgroundImage));
      assert.equal(computed.borderTopStyle, kind === 'hypothesis' ? 'dashed' : 'solid');
      assert.equal(textStyle.fontSize, '20px');
      assert.equal(textStyle.lineHeight, '26px');
      assert.equal(textStyle.fontWeight, String(thoughtCardPresentation(kind).fontWeight));
      const border = kind === 'question'
        ? (theme === 'dark' ? '#9c8058' : '#c6a37b')
        : kind === 'hypothesis'
          ? (theme === 'dark' ? '#a99ac5' : '#9383af')
          : null;
      if (border) assert.equal(computed.borderTopColor, border, kind);
      const background = kind === 'thought'
        ? (theme === 'dark' ? '#2e2826' : '#fbf1e6')
        : (theme === 'dark' ? '#25212a' : '#f7f5f4');
      assert.equal(computed.backgroundColor, background, kind);
    }
  });
}
