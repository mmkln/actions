import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { createResourcePaletteMotion } from './motion.js';

function setup(t, { reduced = false, animationSupport = true } = {}) {
  const browser = new Window();
  const { document } = browser;
  document.body.innerHTML = `
    <div id="launcher" style="border-radius:999px"></div>
    <dialog style="border-radius:24px"><div id="surface"><div id="content"></div></div></dialog>
  `;
  const launcherShell = document.querySelector('#launcher');
  const dialog = document.querySelector('dialog');
  const surface = document.querySelector('#surface');
  const content = document.querySelector('#content');
  const preference = new browser.EventTarget();
  preference.matches = reduced;
  browser.matchMedia = () => preference;
  const expanded = { width: 760, height: 610 };
  let current = expanded;
  launcherShell.getBoundingClientRect = () => ({ width: 370, height: 46 });
  dialog.getBoundingClientRect = () => current;
  const animations = [];
  function animate(element, frames, options) {
    const animation = {
      element, frames, options, onfinish: null, cancelled: false,
      cancel() {
        this.cancelled = true;
        if (element === dialog) current = expanded;
      },
      finish() { this.onfinish?.(); },
    };
    animations.push(animation);
    return animation;
  }
  if (animationSupport) {
    dialog.animate = (frames, options) => animate(dialog, frames, options);
    content.animate = (frames, options) => animate(content, frames, options);
  } else {
    dialog.animate = undefined;
  }
  const motion = createResourcePaletteMotion({ dialog, launcherShell, surface, content });
  t.after(() => {
    motion.destroy();
    browser.close();
  });
  return {
    browser, preference, dialog, launcherShell, surface, motion, animations,
    latest: () => animations.filter(({ element }) => element === dialog).at(-1),
    setFrame: (frame) => { current = frame; },
  };
}

test('opens from the compact capsule without restarting on repeated renders', (t) => {
  const { dialog, launcherShell, motion, animations, latest } = setup(t);
  motion.setOpen(true);
  assert.equal(dialog.open, true);
  assert.equal(dialog.dataset.motion, 'opening');
  assert.equal(launcherShell.inert, true);
  assert.equal(launcherShell.classList.contains('is-concealed'), true);
  assert.deepEqual(latest().frames, [
    { width: '370px', height: '46px', borderRadius: '23px' },
    { width: '760px', height: '610px', borderRadius: '24px' },
  ]);
  assert.equal(latest().options.duration, 220);
  motion.setOpen(true);
  assert.equal(animations.length, 2);
  latest().finish();
  assert.equal(dialog.dataset.motion, 'open');
  assert.equal(dialog.open, true);
  assert.ok(animations.every(({ cancelled }) => cancelled));
});

test('closes the native dialog and restores focus only after collapsing', (t) => {
  const { motion, dialog, launcherShell, surface, animations, latest } = setup(t);
  motion.setOpen(true);
  latest().finish();
  motion.setOpen(false);
  let restored = false;
  motion.whenClosed(() => {
    assert.equal(dialog.open, false);
    assert.equal(launcherShell.inert, false);
    restored = true;
  });
  assert.equal(dialog.dataset.motion, 'closing');
  assert.equal(dialog.open, true);
  assert.equal(surface.inert, true);
  assert.equal(restored, false);
  assert.equal(latest().options.duration, 180);
  assert.equal(latest().frames[1].height, '46px');
  motion.setOpen(false);
  assert.equal(animations.length, 4);
  latest().finish();
  assert.equal(dialog.dataset.motion, 'closed');
  assert.equal(surface.inert, false);
  assert.equal(launcherShell.classList.contains('is-concealed'), false);
  assert.equal(restored, true);
});

test('reversals start from the current frame and discard stale completion and focus', (t) => {
  const { motion, dialog, latest, setFrame } = setup(t);
  motion.setOpen(true);
  const staleOpenFinish = latest().onfinish;
  setFrame({ width: 500, height: 300 });
  motion.setOpen(false);
  assert.equal(latest().frames[0].height, '300px');
  const staleCloseFinish = latest().onfinish;
  let restored = false;
  motion.whenClosed(() => { restored = true; });
  setFrame({ width: 420, height: 160 });
  motion.setOpen(true);
  assert.equal(latest().frames[0].height, '160px');
  staleOpenFinish();
  staleCloseFinish();
  assert.equal(dialog.dataset.motion, 'opening');
  assert.equal(dialog.open, true);
  assert.equal(restored, false);
  latest().finish();
  assert.equal(dialog.dataset.motion, 'open');
});

for (const options of [{ reduced: true }, { animationSupport: false }]) {
  test(`instant accessible fallback: ${JSON.stringify(options)}`, (t) => {
    const { motion, dialog, animations } = setup(t, options);
    motion.setOpen(true);
    assert.equal(dialog.dataset.motion, 'open');
    assert.equal(dialog.open, true);
    motion.setOpen(false);
    assert.equal(dialog.open, false);
    let restored = false;
    motion.whenClosed(() => { restored = true; });
    assert.equal(restored, true);
    assert.equal(animations.length, 0);
  });
}

test('viewport and reduced-motion changes settle against the latest requested state', (t) => {
  const { browser, motion, dialog, preference } = setup(t);
  motion.setOpen(true);
  browser.dispatchEvent(new browser.Event('resize'));
  assert.equal(dialog.dataset.motion, 'open');
  motion.setOpen(false);
  preference.matches = true;
  preference.dispatchEvent(new browser.Event('change'));
  assert.equal(dialog.dataset.motion, 'closed');
  assert.equal(dialog.open, false);
});

test('destroy cancels animations, closes immediately and suppresses queued callbacks', (t) => {
  const { browser, motion, dialog, launcherShell, latest, animations } = setup(t);
  motion.setOpen(true);
  latest().finish();
  motion.setOpen(false);
  const staleFinish = latest().onfinish;
  let restored = false;
  motion.whenClosed(() => { restored = true; });
  motion.destroy();
  staleFinish();
  motion.setOpen(true);
  browser.dispatchEvent(new browser.Event('resize'));
  assert.equal(dialog.open, false);
  assert.equal(motion.isOpenRequested(), false);
  assert.equal(launcherShell.inert, false);
  assert.equal(restored, false);
  assert.ok(animations.every(({ cancelled }) => cancelled));
});
