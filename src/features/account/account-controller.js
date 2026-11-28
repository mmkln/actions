export function createAccountController({
  root,
  themeController,
  onSwitchAccount,
  onSignOut,
  documentRoot = document,
}) {
  const elements = {
    button: root.querySelector('[data-account-button]'),
    avatar: root.querySelector('[data-account-avatar]'),
    label: root.querySelector('[data-account-label]'),
    menu: root.querySelector('[data-account-menu]'),
    menuAvatar: root.querySelector('[data-account-menu-avatar]'),
    email: root.querySelector('[data-account-email]'),
    switchAccount: root.querySelector('[data-switch-account]'),
    signOut: root.querySelector('[data-sign-out]'),
    themePicker: root.querySelector('[data-theme-picker]'),
    themeOptions: [...root.querySelectorAll('[data-theme-value]')],
  };

  let state = {
    open: false,
    busy: false,
    status: 'checking',
    user: null,
  };

  function render() {
    const authenticated = state.status === 'authenticated';
    const checking = state.status === 'checking';
    const email = state.user?.email ?? '';
    const initial = (email.trim().charAt(0) || 'M').toUpperCase();

    root.hidden = !authenticated;
    elements.button.disabled = checking || state.busy;
    elements.button.dataset.authenticated = String(authenticated);
    elements.button.setAttribute(
      'aria-expanded',
      String(authenticated && state.open),
    );
    elements.avatar.hidden = !authenticated;
    elements.avatar.textContent = initial;
    elements.menuAvatar.textContent = initial;
    elements.email.textContent = email;
    elements.label.hidden = authenticated;
    elements.label.textContent = checking ? 'Checking…' : 'Sign in';
    elements.menu.hidden = !authenticated || !state.open;

    if (authenticated) {
      elements.button.setAttribute('aria-haspopup', 'dialog');
      elements.button.title = `Account: ${email}`;
    } else {
      elements.button.removeAttribute('aria-haspopup');
      elements.button.title = checking ? 'Checking your session' : 'Sign in';
    }
  }

  function close() {
    if (!state.open) return;
    state = { ...state, open: false };
    render();
  }

  function toggle() {
    if (state.status !== 'authenticated') return;
    state = { ...state, open: !state.open };
    render();
  }

  function setSession({ status, user }) {
    state = {
      ...state,
      status,
      user,
      open: status === 'authenticated' && state.open,
    };
    render();
  }

  function handleOutsidePointerDown(event) {
    if (!root.contains(event.target)) close();
  }

  function handleThemeClick(event) {
    const option = event.target.closest('[data-theme-value]');
    if (option) themeController.setMode(option.dataset.themeValue);
  }

  function handleSwitchAccount() {
    close();
    onSwitchAccount();
  }

  async function handleSignOut() {
    close();
    state = { ...state, busy: true };
    render();

    try {
      await onSignOut();
    } finally {
      state = { ...state, busy: false };
      render();
    }
  }

  elements.button.addEventListener('click', toggle);
  elements.switchAccount.addEventListener('click', handleSwitchAccount);
  elements.signOut.addEventListener('click', handleSignOut);
  elements.themePicker.addEventListener('click', handleThemeClick);
  documentRoot.addEventListener('pointerdown', handleOutsidePointerDown);

  const unsubscribeTheme = themeController.subscribe(({ mode }) => {
    elements.themeOptions.forEach((option) => {
      const selected = option.dataset.themeValue === mode;
      option.classList.toggle('is-selected', selected);
      option.setAttribute('aria-checked', String(selected));
    });
  });

  render();

  return Object.freeze({
    close,
    setSession,

    focusTrigger() {
      if (state.status === 'authenticated') elements.button.focus();
    },

    destroy() {
      unsubscribeTheme();
      elements.button.removeEventListener('click', toggle);
      elements.switchAccount.removeEventListener('click', handleSwitchAccount);
      elements.signOut.removeEventListener('click', handleSignOut);
      elements.themePicker.removeEventListener('click', handleThemeClick);
      documentRoot.removeEventListener('pointerdown', handleOutsidePointerDown);
    },
  });
}
