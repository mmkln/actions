const OPEN_DURATION = 220;
const CLOSE_DURATION = 180;
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

// Presentation only: the controller still owns the requested open/closed state.
export function createResourcePaletteMotion({ dialog, launcherShell, surface, content }) {
  const browser = dialog.ownerDocument.defaultView;
  const reducedMotion = browser.matchMedia('(prefers-reduced-motion: reduce)');
  let requestedOpen = false;
  let destroyed = false;
  let generation = 0;
  let geometryAnimation = null;
  let contentAnimation = null;
  let closedCallback = null;

  function geometry(element) {
    const { width, height } = element.getBoundingClientRect();
    const radius = parseFloat(browser.getComputedStyle(element).borderTopLeftRadius) || 0;
    return {
      width: `${width}px`,
      height: `${height}px`,
      borderRadius: `${Math.min(radius, width / 2, height / 2)}px`,
    };
  }

  function cancelAnimations() {
    generation += 1;
    if (geometryAnimation) {
      geometryAnimation.onfinish = null;
      geometryAnimation.cancel();
      geometryAnimation = null;
    }
    contentAnimation?.cancel();
    contentAnimation = null;
  }

  function concealLauncher(concealed) {
    // Keep measurable geometry, including after a viewport resize.
    launcherShell.classList.toggle('is-concealed', concealed);
    launcherShell.inert = concealed;
  }

  function settle() {
    cancelAnimations();
    dialog.dataset.motion = requestedOpen ? 'open' : 'closed';
    surface.inert = false;
    concealLauncher(requestedOpen);
    if (!requestedOpen) {
      if (dialog.open) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      }
      const callback = closedCallback;
      closedCallback = null;
      if (!destroyed) callback?.();
    }
  }

  function setOpen(open) {
    if (destroyed || requestedOpen === open) return;
    const wasOpen = dialog.open;
    // Capture the current animated frame before cancelling, so reversals do not jump.
    const from = geometry(wasOpen ? dialog : launcherShell);
    const fromOpacity = wasOpen ? browser.getComputedStyle(content).opacity : '0';
    cancelAnimations();
    requestedOpen = open;
    if (open) {
      closedCallback = null;
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      }
    }
    concealLauncher(true);
    surface.inert = !open;
    dialog.dataset.motion = open ? 'opening' : 'closing';
    const to = geometry(open ? dialog : launcherShell);

    if (reducedMotion.matches || typeof dialog.animate !== 'function'
      || parseFloat(from.width) === 0 || parseFloat(to.width) === 0) {
      settle();
      return;
    }

    const duration = open ? OPEN_DURATION : CLOSE_DURATION;
    const currentGeneration = generation;
    geometryAnimation = dialog.animate([from, to], { duration, easing: EASING, fill: 'both' });
    geometryAnimation.id = 'resource-palette-surface';
    // Cancellation on reversal/destroy is expected, not an unhandled rejection.
    geometryAnimation.finished?.catch(() => {});
    contentAnimation = content.animate([
      { opacity: fromOpacity },
      { opacity: open ? '1' : '0' },
    ], {
      duration: open ? duration - 60 : 100,
      delay: open ? 60 : 0,
      easing: 'ease',
      fill: 'both',
    });
    contentAnimation.finished?.catch(() => {});
    geometryAnimation.onfinish = () => {
      if (!destroyed && generation === currentGeneration) settle();
    };
  }

  function onViewportChange() {
    // Resolve against responsive CSS rather than finishing at an obsolete pixel size.
    if (geometryAnimation) settle();
  }

  function onMotionPreferenceChange() {
    if (reducedMotion.matches && geometryAnimation) settle();
  }

  dialog.dataset.motion = 'closed';
  browser.addEventListener('resize', onViewportChange);
  browser.visualViewport?.addEventListener('resize', onViewportChange);
  reducedMotion.addEventListener('change', onMotionPreferenceChange);

  return {
    setOpen,
    isOpenRequested: () => requestedOpen && !destroyed,
    whenClosed(callback) {
      if (destroyed || requestedOpen) return;
      if (!dialog.open) callback();
      else closedCallback = callback;
    },
    destroy() {
      destroyed = true;
      requestedOpen = false;
      closedCallback = null;
      browser.removeEventListener('resize', onViewportChange);
      browser.visualViewport?.removeEventListener('resize', onViewportChange);
      reducedMotion.removeEventListener('change', onMotionPreferenceChange);
      settle();
    },
  };
}
