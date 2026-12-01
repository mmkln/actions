import assert from 'node:assert/strict';
import test from 'node:test';

import { connectionStatusView } from './connection-status.js';

test('renders a non-modal connection status with retry and dismiss actions', () => {
  const markup = connectionStatusView();

  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-live="polite"/);
  assert.match(markup, /data-connection-retry/);
  assert.match(markup, /data-connection-dismiss/);
  assert.match(markup, /Can’t connect to Actions/);
  assert.doesNotMatch(markup, /canvas__empty/);
});
