import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { createThoughtsConnection, thoughtsConnectionView } from './thoughts-connection.js';

function fixture(t, overrides = {}) {
  const browser = new Window();
  t.after(() => browser.close());
  browser.document.body.innerHTML = `<button id="return">Open</button>${thoughtsConnectionView()}`;
  const root = browser.document.querySelector('[data-thoughts-connection]');
  const api = { status: async () => ({ configured: true, connected: false }), ...overrides };
  const controller = createThoughtsConnection({ root, api });
  const input = root.querySelector('input');
  const submit = () => root.querySelector('form').dispatchEvent(new browser.Event('submit', { bubbles: true, cancelable: true }));
  const flush = async () => { await new Promise((resolve) => setImmediate(resolve)); };
  return { browser, root, controller, input, submit, flush };
}

test('connection rejects malformed tokens and clears the password on close', async (t) => {
  let calls = 0;
  const h = fixture(t, { connect: async () => { calls++; } });
  const trigger = h.browser.document.querySelector('#return');
  await h.controller.open(trigger);
  assert.equal(h.input.type, 'password');
  assert.equal(h.input.autocomplete, 'off');
  h.input.value = 'not-a-token'; h.submit();
  assert.equal(h.input.value, '');
  assert.equal(calls, 0);
  assert.match(h.root.querySelector('[role="alert"]').textContent, /starting with fwt_/);
  h.input.value = 'fwt_secret';
  h.root.querySelector('[data-thoughts-connection-close]').click();
  assert.equal(h.input.value, '');
  assert.equal(h.browser.document.activeElement, trigger);
  assert.equal(h.browser.localStorage.length, 0);
});

test('pending connect clears credentials, prevents duplicates and ignores late replies after account reset', async (t) => {
  let complete; let calls = 0;
  const pending = new Promise((resolve) => { complete = resolve; });
  const h = fixture(t, { connect: () => { calls++; return pending; } });
  await h.controller.open();
  h.input.value = 'fwt_secret'; h.submit(); h.submit();
  assert.equal(calls, 1);
  assert.equal(h.input.value, '');
  h.controller.reset();
  complete({ configured: true, connected: true });
  await h.flush();
  assert.equal(h.controller.isOpen(), false);
  assert.equal(h.controller.canEditType(), false);
  assert.equal(h.input.value, '');
});

test('failed connection keeps no credential, displays error and allows retry', async (t) => {
  const h = fixture(t, { connect: async () => { throw new Error('Invalid or expired token.'); } });
  await h.controller.open();
  h.input.value = 'fwt_secret'; h.submit(); await h.flush();
  assert.equal(h.input.value, '');
  assert.equal(h.controller.canEditType(), false);
  assert.equal(h.input.disabled, false);
  assert.match(h.root.querySelector('[role="alert"]').textContent, /expired/);
});

test('disconnect removes connection and stale status replies cannot restore it', async (t) => {
  let complete;
  const h = fixture(t, {
    status: async () => ({ configured: true, connected: true }),
    disconnect: async () => {},
  });
  await h.controller.open();
  assert.equal(h.controller.canEditType(), true);
  h.root.querySelector('[data-thoughts-connection-disconnect]').click();
  await h.flush();
  assert.equal(h.controller.canEditType(), false);
  const pending = fixture(t, { status: () => new Promise((resolve) => { complete = resolve; }) });
  const opening = pending.controller.open();
  pending.controller.reset();
  complete({ configured: true, connected: true });
  await opening;
  assert.equal(pending.controller.canEditType(), false);
  assert.equal(pending.root.hidden, true);
});

test('old backend and missing encryption key never enable type editing', async (t) => {
  for (const status of [
    async () => { throw Object.assign(new Error('Not found'), { status: 404 }); },
    async () => ({ configured: false, connected: false, detail: 'Configure token storage in Actions.' }),
  ]) {
    const h = fixture(t, { status });
    await h.controller.open();
    assert.equal(h.controller.canEditType(), false);
    assert.equal(h.input.disabled, true);
    assert.match(h.root.querySelector('[role="alert"]').textContent, /Actions/);
  }
});

test('connection modal traps keyboard focus and Escape clears secrets', async (t) => {
  const h = fixture(t);
  await h.controller.open();
  const close = h.root.querySelector('[data-thoughts-connection-close]');
  close.focus();
  close.dispatchEvent(new h.browser.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
  assert.equal(h.browser.document.activeElement, h.input);
  h.input.value = 'fwt_secret';
  h.input.dispatchEvent(new h.browser.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(h.input.value, '');
  assert.equal(h.root.hidden, true);
});
