import { createResourcePalette } from '../resource-palette/controller.js';
import { createCanvasCreation } from '../canvas-creation/controller.js';

export function createBoardWorkspace({
  host,
  catalogApi,
  getContext,
  creationOptions = null,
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

  const creation = creationOptions && createCanvasCreation({
    ...creationOptions,
    catalogApi,
    onChange: syncDisabled,
    onCreated: palette.invalidateSearch,
    addExisting: (placement) => palette.open({ placement }),
  });

  function syncDisabled() {
    palette.setDisabled(!active || disabled || Boolean(creation?.isOpen()));
  }

  function activate() {
    active = true;
    syncDisabled();
  }

  function deactivate() {
    active = false;
    creation?.reset();
    palette.close({ restoreFocus: false });
    syncDisabled();
  }

  return Object.freeze({
    activate,
    closePalette: palette.close,
    closeOverlay(options) {
      creation?.close(options);
      palette.close(options);
    },
    deactivate,
    destroy() {
      creation?.reset();
      palette.destroy();
    },
    isOverlayOpen: () => palette.isOpen() || Boolean(creation?.isOpen()),
    handleKeyDown: (event) => creation?.handleKeyDown(event) ?? false,
    openCreationMenu(anchor) {
      if (!creation || !active || disabled || palette.isOpen() || creation.isOpen()) return;
      onOpen();
      creation.open(anchor);
    },
    openPalette: palette.open,
    refresh: palette.refresh,
    render: palette.refresh,
    reset() {
      creation?.reset();
      palette.reset();
    },
    setDisabled(nextDisabled) {
      disabled = Boolean(nextDisabled);
      syncDisabled();
    },
    update() {},
  });
}
