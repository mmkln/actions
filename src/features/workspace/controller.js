export function createWorkspaceController({ workspaces }) {
  let activeWorkspace = null;
  let activeView = null;

  function activate(view) {
    const nextWorkspace = workspaces[view?.mode] ?? null;
    if (nextWorkspace === activeWorkspace) {
      activeView = view;
      activeWorkspace?.update?.(view);
      return;
    }

    activeWorkspace?.deactivate?.();
    activeWorkspace = nextWorkspace;
    activeView = view;
    activeWorkspace?.activate?.(view);
  }

  function render() {
    activeWorkspace?.render?.(activeView);
  }

  function handleKeyDown(event) {
    return activeWorkspace?.handleKeyDown?.(event, activeView) === true;
  }

  function isOverlayOpen() {
    return activeWorkspace?.isOverlayOpen?.() === true;
  }

  function closeOverlay(options) {
    activeWorkspace?.closeOverlay?.(options);
  }

  function destroy() {
    activeWorkspace?.deactivate?.();
    activeWorkspace = null;
    activeView = null;
    new Set(Object.values(workspaces)).forEach((workspace) => {
      workspace?.destroy?.();
    });
  }

  return Object.freeze({
    activate,
    closeOverlay,
    destroy,
    handleKeyDown,
    isOverlayOpen,
    render,
  });
}
