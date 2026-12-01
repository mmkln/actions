import {
  createDecompositionStepPicker,
} from '../decomposition-step-picker/controller.js';

export function createDecompositionWorkspace({
  host,
  catalogApi,
  isStep,
  onAddStep,
  onOpen = () => {},
  onRestoreFocus = () => {},
  onExit = () => {},
  createPicker = createDecompositionStepPicker,
}) {
  let active = false;
  let disabled = true;
  let rootItemId = null;

  const picker = createPicker({
    host,
    catalogApi,
    isStep,
    onAddStep,
    onOpen,
    onClose: onRestoreFocus,
  });

  function syncDisabled() {
    picker.setDisabled(!active || disabled);
  }

  function setView(view) {
    rootItemId = view?.rootItemId ?? null;
  }

  function activate(view) {
    active = true;
    setView(view);
    syncDisabled();
  }

  function update(view) {
    const previousRoot = rootItemId;
    setView(view);
    if (previousRoot !== rootItemId) {
      picker.close({ restoreFocus: false });
    }
    syncDisabled();
  }

  function deactivate() {
    active = false;
    rootItemId = null;
    picker.close({ restoreFocus: false });
    syncDisabled();
  }

  function openStepPicker() {
    if (!active || disabled || !rootItemId) return;
    picker.open({ parentId: rootItemId });
  }

  function handleKeyDown(event) {
    if (active && !picker.isOpen() && event.key === 'Escape') {
      event.preventDefault();
      onExit();
      return true;
    }
    if (
      !active
      || disabled
      || picker.isOpen()
      || !(event.metaKey || event.ctrlKey)
      || event.altKey
      || event.code !== 'KeyK'
    ) return false;

    event.preventDefault();
    openStepPicker();
    return true;
  }

  return Object.freeze({
    activate,
    closeStepPicker: picker.close,
    closeOverlay: picker.close,
    deactivate,
    destroy: picker.destroy,
    handleKeyDown,
    isOverlayOpen: picker.isOpen,
    openStepPicker,
    refresh: picker.refresh,
    render: picker.refresh,
    reset: picker.reset,
    setDisabled(nextDisabled) {
      disabled = Boolean(nextDisabled);
      syncDisabled();
    },
    update,
  });
}
