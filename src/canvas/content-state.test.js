import assert from 'node:assert/strict';
import test from 'node:test';

import { shouldShowCanvasEmptyState } from './content-state.js';

test('does not show a placeholder before the canvas is loaded', () => {
  assert.equal(shouldShowCanvasEmptyState({
    canvas: null,
    error: null,
  }), false);
});

test('shows the empty state only for a loaded empty board', () => {
  assert.equal(shouldShowCanvasEmptyState({
    canvas: { items: [] },
    error: null,
  }), true);
});

test('does not show the empty state when the canvas has items', () => {
  assert.equal(shouldShowCanvasEmptyState({
    canvas: { items: [{ id: 'item-1' }] },
    error: null,
  }), false);
});

test('does not show the empty state for errors', () => {
  assert.equal(shouldShowCanvasEmptyState({
    canvas: { items: [] },
    error: new Error('Unavailable'),
  }), false);
});
