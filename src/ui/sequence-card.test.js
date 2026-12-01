import assert from 'node:assert/strict';
import test from 'node:test';

import { sequenceCardView } from './sequence-card.js';

test('renders current sequence progress and escapes its title', () => {
  const html = sequenceCardView({
    title: '<Data>',
    step: 2,
    total: 4,
    state: 'current',
  });

  assert.match(html, /NOW/);
  assert.match(html, /2 of 4/);
  assert.match(html, /&lt;Data&gt;/);
});
