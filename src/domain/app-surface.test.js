import assert from 'node:assert/strict';
import test from 'node:test';

import { deriveAppSurface } from './app-surface.js';

test('never shows the guest screen while restoring a session', () => {
  assert.deepEqual(deriveAppSurface('checking'), {
    authenticated: false,
    checking: true,
    showGuestLanding: false,
    showSessionError: false,
    showWorkspace: false,
  });
});

test('shows the guest surface when there is no authenticated session', () => {
  assert.deepEqual(deriveAppSurface('guest'), {
    authenticated: false,
    checking: false,
    showGuestLanding: true,
    showSessionError: false,
    showWorkspace: false,
  });
});

test('shows only the workspace for an authenticated session', () => {
  assert.deepEqual(deriveAppSurface('authenticated'), {
    authenticated: true,
    checking: false,
    showGuestLanding: false,
    showSessionError: false,
    showWorkspace: true,
  });
});

test('a session error is retryable without showing the guest or the workspace', () => {
  const surface = deriveAppSurface('error');
  assert.equal(surface.showSessionError, true);
  assert.equal(surface.showGuestLanding || surface.showWorkspace, false);
});
