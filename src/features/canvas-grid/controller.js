import { loadGridPreferences, saveGridPreferences } from './preferences.js';

export function createBoardGrid(hud, viewport, storage) {
  const button = hud.querySelector('[data-grid-settings]');
  const panel = hud.querySelector('[data-grid-panel]');
  const visible = panel.querySelector('[name="visible"]');
  const snap = panel.querySelector('[name="snap"]');
  let userId;
  let board = true;

  function open(value) {
    panel.hidden = !value;
    button.setAttribute('aria-expanded', String(value));
    if (value) visible.focus();
  }

  function render() {
    button.hidden = !board;
    viewport.toggleAttribute('data-hide-grid', board && !visible.checked);
    button.classList.toggle('is-enabled', snap.checked);
  }

  button.addEventListener('click', () => open(panel.hidden));
  panel.addEventListener('change', () => {
    saveGridPreferences(storage, userId, { visible: visible.checked, snap: snap.checked });
    render();
  });
  function dismiss(event) {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) open(false);
  }
  document.addEventListener('pointerdown', dismiss, true);
  document.addEventListener('focusin', dismiss);
  hud.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    open(false);
    button.focus();
  });

  return {
    load(id) {
      userId = id;
      const prefs = loadGridPreferences(storage, id);
      visible.checked = prefs.visible;
      snap.checked = prefs.snap;
      render();
    },
    setBoard(active) {
      board = active;
      if (!board) open(false);
      render();
    },
    snapEnabled: () => board && snap.checked,
  };
}
