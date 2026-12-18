import { createBoardWorkspace } from '../board/controller.js';
import { createContextNavigator } from './controller.js';

// The only module that knows both the board and this optional feature.
export function createBoardWithContextNavigator(boardOptions, ports, {
  createBase = createBoardWorkspace,
  createNavigator = createContextNavigator,
} = {}) {
  let navigator = null;
  let destroyed = false;
  const board = createBase({
    ...boardOptions,
    onOpen(...args) {
      navigator?.close({ restoreFocus: false });
      boardOptions.onOpen?.(...args);
    },
  });
  navigator = createNavigator({
    ...ports,
    onOpen() { board.closePalette({ restoreFocus: false }); },
  });

  return Object.freeze({
    ...board,
    activate(view) { board.activate(view); navigator.activate(); },
    deactivate() { navigator.deactivate(); board.deactivate(); },
    render() { board.render(); navigator.refresh(); },
    refresh() { board.refresh(); navigator.refresh(); },
    setDisabled(value) { board.setDisabled(value); navigator.setDisabled(value); },
    isOverlayOpen: () => board.isOverlayOpen() || navigator.isOpen(),
    closeOverlay(options) { navigator.close(options); board.closeOverlay(options); },
    handleKeyDown(event) {
      return navigator.handleKeyDown(event) || board.handleKeyDown?.(event) === true;
    },
    handleKeyUp(event) {
      const handled = navigator.handleKeyUp(event);
      return board.handleKeyUp?.(event) === true || handled;
    },
    reset() { navigator.reset(); board.reset(); },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      navigator.destroy();
      board.destroy();
    },
  });
}
