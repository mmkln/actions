import assert from 'node:assert/strict';
import test from 'node:test';

import { decompositionCardView } from './decomposition-card.js';

test('renders a dedicated root action card', () => {
  const markup = decompositionCardView({
    title: 'Launch customer onboarding',
    role: 'root',
  });

  assert.match(markup, /decomposition-card--root/);
  assert.doesNotMatch(markup, /decomposition-card__label/);
  assert.doesNotMatch(markup, />Action</);
  assert.match(markup, /Launch customer onboarding/);
  assert.match(markup, /data-card-open/);
});

test('escapes decomposition titles and preserves the step role', () => {
  const markup = decompositionCardView({
    title: '<Prepare> & publish',
  });

  assert.match(markup, /decomposition-card--step/);
  assert.match(markup, /&lt;Prepare&gt; &amp; publish/);
  assert.doesNotMatch(markup, /<Prepare>/);
});

test('renders the shared skeleton while the action is loading', () => {
  const markup = decompositionCardView({
    title: 'Hidden title',
    loading: true,
  });

  assert.match(markup, /data-loading="true"/);
  assert.match(markup, /card-skeleton/);
  assert.match(markup, /data-card-open[^>]*disabled/);
  assert.doesNotMatch(markup, /Hidden title/);
});
