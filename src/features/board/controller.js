import { createResourcePalette } from '../resource-palette/controller.js';

export function createBoardWorkspace({
  host,
  catalogApi,
  getContext,
  onOpen = () => {},
  createPalette = createResourcePalette,
}) {
  let active = false;
  let disabled = true;

  const palette = createPalette({
    host,
    catalogApi,
    getContext,
    onOpen,
  });

  function syncDisabled() {
    palette.setDisabled(!active || disabled);
  }

  function activate() {
    active = true;
    syncDisabled();
  }

  function deactivate() {
    active = false;
    palette.close({ restoreFocus: false });
    syncDisabled();
  }

  return Object.freeze({
    activate,
    closePalette: palette.close,
    closeOverlay: palette.close,
    deactivate,
    destroy: palette.destroy,
    isOverlayOpen: palette.isOpen,
    openPalette: palette.open,
    refresh: palette.refresh,
    render: palette.refresh,
    reset: palette.reset,
    setDisabled(nextDisabled) {
      disabled = Boolean(nextDisabled);
      syncDisabled();
    },
    update() {},
  });
}
