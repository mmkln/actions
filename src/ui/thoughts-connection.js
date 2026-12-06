import { icon } from './icons.js';

export function thoughtsConnectionView() {
  return `
    <div class="resource-editor-backdrop thoughts-connection-backdrop" data-thoughts-connection hidden>
      <form class="resource-editor" role="dialog" aria-modal="true" aria-labelledby="thoughts-connection-title" aria-describedby="thoughts-connection-help">
        <header class="resource-editor__header">
          <h2 id="thoughts-connection-title">Flying Thoughts</h2>
          <button type="button" class="icon-button" aria-label="Close connection settings" data-thoughts-connection-close>${icon('close')}</button>
        </header>
        <div class="thoughts-connection__body">
          <p id="thoughts-connection-help">Connect a personal token from your Flying Thoughts account to edit thought types. Text editing does not require a token.</p>
          <p>Required permissions: <code>thoughts:read</code> and <code>thoughts:write</code>. No delete permission needed.</p>
          <p role="status" data-thoughts-connection-status></p>
          <label for="thoughts-connection-token">Personal token</label>
          <div class="resource-editor__field">
            <input id="thoughts-connection-token" type="password" placeholder="fwt_…" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="512" required data-thoughts-connection-token>
          </div>
          <p class="thoughts-connection__privacy">Stored encrypted in Actions, never in browser storage. Changes save directly to Flying Thoughts; concurrent changes to the same field use the last save.</p>
          <p class="thoughts-connection__error" role="alert" data-thoughts-connection-error hidden></p>
        </div>
        <footer class="resource-editor__footer">
          <button type="button" class="resource-editor__delete" data-thoughts-connection-disconnect hidden>Disconnect</button>
          <button type="submit" class="resource-editor__save" data-thoughts-connection-save>Connect</button>
        </footer>
      </form>
    </div>`;
}

function connectionError(error) {
  if (error?.status === 404) return 'Update Actions backend to enable thought type editing.';
  if (error?.payload?.token) return 'Enter a Flying Thoughts personal token starting with fwt_.';
  return error?.message || 'Could not check the Flying Thoughts connection. Try again.';
}

export function createThoughtsConnection({ root, api, onChange = () => {} }) {
  const form = root.querySelector('form');
  const input = root.querySelector('[data-thoughts-connection-token]');
  const closeButton = root.querySelector('[data-thoughts-connection-close]');
  const save = root.querySelector('[data-thoughts-connection-save]');
  const disconnect = root.querySelector('[data-thoughts-connection-disconnect]');
  const statusText = root.querySelector('[data-thoughts-connection-status]');
  const errorText = root.querySelector('[data-thoughts-connection-error]');
  let state = { configured: false, connected: false, loading: false, error: '' };
  let opened = false;
  let busy = false;
  let generation = 0;
  let returnFocus = null;

  function render() {
    root.hidden = !opened;
    statusText.textContent = state.loading ? 'Checking connection…'
      : state.connected ? 'Connected. Enter a new token to replace it.'
        : state.configured ? 'Not connected.' : 'Token connection is not available.';
    errorText.hidden = !state.error;
    errorText.textContent = state.error;
    input.disabled = busy || state.loading || !state.configured;
    closeButton.disabled = busy;
    save.disabled = input.disabled || !input.value.trim();
    save.textContent = busy ? 'Saving…' : state.connected ? 'Replace token' : 'Connect';
    disconnect.hidden = !state.connected;
    disconnect.disabled = busy || state.loading;
  }

  function publish() { render(); onChange(); }

  async function refresh() {
    const requestId = ++generation;
    state = { ...state, loading: true, error: '' };
    publish();
    try {
      if (!api) throw new Error('Thoughts token connection is not available.');
      const result = await api.status();
      if (requestId !== generation) return;
      state = { configured: result.configured === true, connected: result.connected === true,
        loading: false, error: result.connected ? '' : result.detail ?? '' };
    } catch (error) {
      if (requestId !== generation) return;
      state = { configured: false, connected: false, loading: false, error: connectionError(error) };
    }
    publish();
  }

  function close({ force = false, restoreFocus = true } = {}) {
    if (busy && !force) return;
    opened = false;
    input.value = '';
    publish();
    if (restoreFocus && returnFocus?.isConnected) returnFocus.focus();
    returnFocus = null;
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || state.loading || !state.configured) return;
    let token = input.value.trim();
    input.value = '';
    if (!/^fwt_[A-Za-z0-9_-]+$/.test(token)) {
      state = { ...state, error: 'Enter a Flying Thoughts personal token starting with fwt_.' };
      publish();
      return;
    }
    const requestId = ++generation;
    busy = true;
    state = { ...state, error: '' };
    publish();
    try {
      const pending = api.connect(token);
      token = '';
      const result = await pending;
      if (requestId !== generation) return;
      state = { configured: result.configured === true, connected: result.connected === true, loading: false, error: '' };
      busy = false;
      close();
    } catch (error) {
      if (requestId !== generation) return;
      state = { ...state, error: connectionError(error) };
    } finally {
      token = '';
      if (requestId === generation) { busy = false; publish(); }
    }
  }

  async function remove() {
    if (busy || state.loading) return;
    const requestId = ++generation;
    busy = true;
    input.value = '';
    state = { ...state, error: '' };
    publish();
    try {
      await api.disconnect();
      if (requestId !== generation) return;
      state = { configured: true, connected: false, loading: false, error: '' };
    } catch (error) {
      if (requestId !== generation) return;
      state = { ...state, error: connectionError(error) };
    } finally {
      if (requestId === generation) { busy = false; publish(); input.focus(); }
    }
  }

  function keydown(event) {
    if (!opened) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key !== 'Tab') return;
    const focusable = [...form.querySelectorAll('button, input')].filter((el) => !el.hidden && !el.disabled);
    const first = focusable[0]; const last = focusable.at(-1);
    const active = root.ownerDocument.activeElement;
    if (!first) { event.preventDefault(); return; }
    if (event.shiftKey && (active === first || !focusable.includes(active))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (active === last || !focusable.includes(active))) {
      event.preventDefault(); first.focus();
    }
  }

  input.addEventListener('input', render);
  form.addEventListener('submit', submit);
  closeButton.addEventListener('click', () => close());
  disconnect.addEventListener('click', remove);
  root.addEventListener('pointerdown', (event) => { if (event.target === root) close(); });
  root.addEventListener('keydown', keydown);

  return Object.freeze({
    refresh,
    isOpen: () => opened,
    canEditType: () => state.configured && state.connected && !state.loading,
    status: () => ({ ...state }),
    async open(trigger = root.ownerDocument.activeElement) {
      if (opened) return;
      returnFocus = trigger;
      opened = true;
      input.value = '';
      const checking = refresh();
      closeButton.focus();
      await checking;
      if (opened) (input.disabled ? closeButton : input).focus();
    },
    invalidate(error) {
      ++generation;
      state = { ...state, loading: false, connected: false, error: connectionError(error) };
      publish();
    },
    reset() {
      ++generation;
      busy = false;
      state = { configured: false, connected: false, loading: false, error: '' };
      close({ force: true, restoreFocus: false });
    },
  });
}
