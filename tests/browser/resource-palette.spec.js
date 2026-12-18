import { expect, test } from '@playwright/test';

const selectors = {
  shell: '[data-resource-palette-launcher-shell]',
  launcher: '[data-resource-palette-launcher]',
  dialog: '[data-resource-palette-dialog]',
  bar: '[data-resource-palette-searchbar]',
  input: '[data-resource-palette-input]',
  results: '[data-resource-palette-results]',
  create: '[data-resource-command-key="choose-type"]',
  close: '[data-resource-palette-close]:visible',
};

async function load(page, theme = 'dark') {
  await page.goto(`/tests/browser/fixtures/resource-palette.html?theme=${theme}`);
  await expect(page.locator(selectors.launcher)).toBeEnabled();
}

async function open(page) {
  await page.locator(selectors.launcher).click();
  await expect(page.locator(selectors.dialog)).toHaveAttribute('data-motion', 'open');
  await expect(page.locator(selectors.input)).toBeFocused();
}

async function expectSameBar(page, previous) {
  const current = await page.locator(selectors.bar).boundingBox();
  expect(current).not.toBeNull();
  for (const key of ['x', 'y', 'width', 'height']) {
    expect(Math.abs(current[key] - previous[key]), `bar ${key} must remain fixed`).toBeLessThan(1);
  }
}

const sizes = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'narrow', width: 390, height: 844 },
  { name: 'short', width: 844, height: 390 },
];

for (const theme of ['light', 'dark']) {
  for (const size of sizes) {
    test(`${theme} ${size.name}: bottom anchoring, scrolling and type selection`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await load(page, theme);
      const collapsed = await page.locator(selectors.shell).boundingBox();
      const label = await page.locator('.resource-palette-launcher__label').boundingBox();
      expect(collapsed.height).toBe(46); // 44px content and the two 1px borders.
      await expect(page.locator('.resource-palette-launcher__label')).toHaveCSS('font-size', '14.5px');
      await open(page);
      await expect(page.locator(selectors.shell)).toBeHidden();
      const dialog = page.locator(selectors.dialog);
      const box = await dialog.boundingBox();
      const inputBox = await page.locator(selectors.input).boundingBox();
      await expect(page.locator(selectors.input)).toHaveCSS('font-size', '14.5px');
      expect(Math.abs(box.y + box.height - collapsed.y - collapsed.height)).toBeLessThan(1);
      expect(Math.abs(inputBox.y + inputBox.height / 2 - label.y - label.height / 2)).toBeLessThan(1);
      expect(box.x).toBeGreaterThanOrEqual(9);
      expect(box.y).toBeGreaterThanOrEqual(15);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width - 9);
      if (size.name === 'desktop') {
        expect(box.width).toBe(760);
        expect(box.height).toBe(610);
      }

      const bar = await page.locator(selectors.bar).boundingBox();
      await expect(page.locator(`${selectors.results} [role="option"]`)).toHaveCount(30);
      // Real wheel scrolling must move the result list, not the input or dialog.
      await page.locator(selectors.results).hover();
      await page.mouse.wheel(0, 1000);
      await expect.poll(() => page.locator(selectors.results).evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expectSameBar(page, bar);
      expect(await dialog.evaluate((element) => element.scrollTop)).toBe(0);

      await page.locator(selectors.input).fill('відео');
      await expect(page.locator(`${selectors.results} [role="option"]`)).toHaveCount(6);
      await expectSameBar(page, bar);
      await page.screenshot({ path: testInfo.outputPath('search.png') });

      const input = await page.locator(selectors.input).elementHandle();
      await page.locator(selectors.create).click();
      await expect(page.locator('[data-resource-palette-type-screen]')).toBeVisible();
      await expect(page.locator('[data-resource-create-kind="action"]')).toBeFocused();
      await expect(page.locator(selectors.input)).toBeVisible();
      await expect(page.locator(selectors.input)).not.toBeEditable();
      expect(await input.evaluate((element) => element === document.querySelector('[data-resource-palette-input]'))).toBe(true);
      await expectSameBar(page, bar);
      await page.screenshot({ path: testInfo.outputPath('choose-type.png') });
      await page.locator('[data-resource-palette-back]').click();
      await expect(page.locator(selectors.input)).toBeFocused();
      await expect(page.locator(selectors.input)).toHaveValue('відео');
      await expectSameBar(page, bar);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect(await dialog.evaluate((element) => element.scrollTop)).toBe(0);
      await input.dispose();
    });
  }
}

test('place, clear, create, back and close preserve their distinct behavior and focus', async ({ page }) => {
  await load(page);
  await page.keyboard.press('Control+k');
  const input = page.locator(selectors.input);
  await expect(input).toBeFocused();
  await input.fill('Змонтувати');
  await page.locator('[data-resource-command-key="action:edit-video"]').click();
  await expect(page.locator('[data-resource-command-key="action:edit-video"]')).toBeDisabled();
  await expect(input).toHaveValue('Змонтувати');
  await expect(input).toBeFocused();

  await page.locator('[data-resource-palette-clear]').click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect(page.locator('[data-resource-palette-clear]')).toBeHidden();
  await expect(page.locator(selectors.dialog)).toBeVisible();
  await input.fill('New draft');
  await page.locator(selectors.create).click();
  await page.keyboard.press('Escape');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('New draft');
  await page.locator(selectors.create).click();
  await page.locator('[data-resource-create-kind="action"]').click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  expect(await page.evaluate(() => window.paletteFixture.state.placed.length)).toBe(2);

  await page.locator(selectors.close).click();
  await expect(page.locator(selectors.dialog)).toBeHidden();
  await expect(page.locator(selectors.launcher)).toBeFocused();
  await open(page);
  // The dialog keeps keyboard focus inside; it cannot reach canvas controls.
  for (let index = 0; index < 12; index += 1) {
    await page.keyboard.press('Tab');
    const focus = await page.locator(selectors.dialog).evaluate((element) => ({
      inside: element.contains(document.activeElement),
      // Native dialogs allow Tab to reach browser chrome, but not the inert page.
      browserChrome: !document.hasFocus() && document.activeElement === document.body,
    }));
    expect(focus.inside || focus.browserChrome, JSON.stringify(focus)).toBe(true);
  }
  await input.focus();
  await page.locator('.fixture-background-button').evaluate((element) => element.focus());
  await expect(input).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator(selectors.launcher)).toBeFocused();
  await open(page);
  await page.mouse.click(5, 5);
  await expect(page.locator(selectors.dialog)).toBeHidden();
});

// Freeze the actual Web Animation timeline, not a timeout or a fake CSS transition.
async function motionFrame(page, progress, action = null) {
  return page.evaluate(({ progress, action }) => {
    const dialog = document.querySelector('[data-resource-palette-dialog]');
    const input = document.querySelector('[data-resource-palette-input]');
    if (action === 'open') document.querySelector('[data-resource-palette-launcher]').click();
    if (action === 'close') input.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }));
    if (action === 'close-button') {
      dialog.querySelector('[data-resource-palette-type-screen] [data-resource-palette-close]').click();
    }
    if (action === 'reopen') document.dispatchEvent(new KeyboardEvent('keydown', {
      code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true,
    }));
    const animation = dialog.getAnimations().find(({ id }) => id === 'resource-palette-surface');
    if (!animation) throw new Error('Expected a real palette geometry animation');
    animation.pause();
    animation.currentTime = animation.effect.getTiming().duration * progress;
    for (const fade of dialog.querySelector('.resource-palette-body').getAnimations()) {
      fade.pause();
      fade.currentTime = animation.currentTime;
    }
    const box = dialog.getBoundingClientRect();
    const field = input.getBoundingClientRect();
    return {
      width: box.width, height: box.height, bottom: box.bottom,
      inputCenter: field.y + field.height / 2,
      font: getComputedStyle(input).fontSize,
      iconWidth: dialog.querySelector('.resource-palette-searchbar__icon').getBoundingClientRect().width,
      transform: getComputedStyle(dialog).transform,
      phase: dialog.dataset.motion,
    };
  }, { progress, action });
}

async function finishMotion(page) {
  await page.locator(selectors.dialog).evaluate((dialog) => {
    dialog.getAnimations().find(({ id }) => id === 'resource-palette-surface').finish();
  });
}

for (const theme of ['light', 'dark']) {
  test(`${theme}: smooth expansion and collapse preserve the bottom edge and text size`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await load(page, theme);
    const capsule = await page.locator(selectors.shell).boundingBox();
    const label = await page.locator('.resource-palette-launcher__label').boundingBox();
    await page.locator(selectors.launcher).hover();
    // Hover alone does not add the old thick focus halo.
    await expect.poll(() => page.locator(selectors.shell).evaluate((element) => (
      getComputedStyle(element).boxShadow.includes('0px 0px 0px')
    ))).toBe(false);
    await page.screenshot({ path: testInfo.outputPath('compact.png') });
    const start = await motionFrame(page, 0, 'open');
    expect(start.width).toBe(capsule.width);
    expect(start.height).toBe(capsule.height);
    await page.locator(selectors.input).evaluate((element) => { element.value = 'відео'; });
    await page.locator(selectors.dialog).evaluate((dialog) => {
      window.paletteOpeningAnimation = dialog.getAnimations().find(({ id }) => id === 'resource-palette-surface');
      dialog.querySelector('input').dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.locator(`${selectors.results} [role="option"]`)).toHaveCount(6);
    expect(await page.locator(selectors.dialog).evaluate((dialog) => (
      dialog.getAnimations().includes(window.paletteOpeningAnimation)
    ))).toBe(true);
    const middle = await motionFrame(page, 0.4);
    expect(middle.width).toBeGreaterThan(capsule.width);
    expect(middle.width).toBeLessThan(760);
    expect(middle.height).toBeGreaterThan(capsule.height);
    expect(middle.height).toBeLessThan(610);
    for (const frame of [start, middle]) {
      expect(Math.abs(frame.bottom - capsule.y - capsule.height)).toBeLessThan(1);
      expect(Math.abs(frame.inputCenter - label.y - label.height / 2)).toBeLessThan(1);
      expect(frame.font).toBe('14.5px');
      expect(frame.iconWidth).toBe(18);
      expect(frame.transform).toMatch(/^matrix\(1, 0, 0, 1,/);
    }
    await page.screenshot({ path: testInfo.outputPath('expanding.png') });
    await finishMotion(page);
    await expect(page.locator(selectors.dialog)).toHaveAttribute('data-motion', 'open');
    await page.screenshot({ path: testInfo.outputPath('expanded.png') });
    const closing = await motionFrame(page, 0.4, 'close');
    expect(closing.phase).toBe('closing');
    expect(closing.height).toBeGreaterThan(capsule.height);
    expect(closing.height).toBeLessThan(610);
    expect(Math.abs(closing.bottom - start.bottom)).toBeLessThan(1);
    await expect(page.locator(selectors.shell)).toBeHidden();
    await expect(page.locator(selectors.launcher)).not.toBeFocused();
    expect(await page.locator(selectors.dialog).evaluate((element) => element.open)).toBe(true);
    await finishMotion(page);
    await expect(page.locator(selectors.dialog)).toBeHidden();
    await expect(page.locator(selectors.launcher)).toBeFocused();
    expect((await page.locator(selectors.shell).boundingBox()).height).toBe(46);
  });
}

test('rapid reversals preserve the current frame and do not close or steal focus later', async ({ page }) => {
  await load(page);
  const opening = await motionFrame(page, 0.35, 'open');
  const reversed = await motionFrame(page, 0, 'close');
  expect(Math.abs(opening.height - reversed.height)).toBeLessThan(1);
  const closing = await motionFrame(page, 0.35);
  const reopened = await motionFrame(page, 0, 'reopen');
  expect(Math.abs(closing.height - reopened.height)).toBeLessThan(1);
  await finishMotion(page);
  await expect(page.locator(selectors.dialog)).toHaveAttribute('data-motion', 'open');
  await expect(page.locator(selectors.input)).toBeFocused();
  await expect(page.locator(selectors.shell)).toBeHidden();
  await page.locator(selectors.input).fill('Still open');
  await expect(page.locator(selectors.dialog)).toHaveAttribute('data-motion', 'open');
});

test('reduced motion is immediate, including when enabled during expansion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load(page);
  await open(page);
  expect(await page.locator(selectors.dialog).evaluate((element) => element.getAnimations().length)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator(selectors.launcher)).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await motionFrame(page, 0.3, 'open');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator(selectors.dialog)).toHaveAttribute('data-motion', 'open');
  expect(await page.locator(selectors.dialog).evaluate((element) => element.getAnimations().length)).toBe(0);
});

test('resizing during a transition resolves to responsive geometry without leaving a stale animation', async ({ page }) => {
  await load(page);
  await motionFrame(page, 0.3, 'open');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(selectors.dialog)).toHaveAttribute('data-motion', 'open');
  const box = await page.locator(selectors.dialog).boundingBox();
  expect(box.width).toBe(370);
  expect(box.x).toBe(10);
  await motionFrame(page, 0.3, 'close');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator(selectors.dialog)).toBeHidden();
  await expect(page.locator(selectors.launcher)).toBeFocused();
});

test('closing from type selection keeps the visible content until collapse finishes', async ({ page }) => {
  await load(page);
  await open(page);
  await page.locator(selectors.input).fill('Keep this draft');
  await page.locator(selectors.create).click();
  await expect(page.locator('[data-resource-create-kind="action"]')).toBeFocused();
  await motionFrame(page, 0.4, 'close-button');
  await expect(page.locator('[data-resource-palette-type-screen]')).toBeVisible();
  await expect(page.locator('[data-resource-palette-search-screen]')).toBeHidden();
  await expect(page.locator(selectors.input)).toHaveValue('Keep this draft');
  expect(await page.locator('.resource-palette-dialog__surface').evaluate((element) => element.inert)).toBe(true);
  await expect(page.locator(selectors.launcher)).not.toBeFocused();
  await finishMotion(page);
  await expect(page.locator(selectors.launcher)).toBeFocused();
  await open(page);
  await expect(page.locator('[data-resource-palette-search-screen]')).toBeVisible();
  await expect(page.locator(selectors.input)).toHaveValue('Keep this draft');
});

test('compact launcher keeps a visible keyboard focus indicator', async ({ page }) => {
  await load(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('.fixture-background-button')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator(selectors.launcher)).toBeFocused();
  await expect.poll(() => page.locator(selectors.shell).evaluate((element) => (
    getComputedStyle(element).boxShadow.includes('0px 0px 0px 2px')
  ))).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.locator(selectors.dialog)).toHaveAttribute('data-motion', 'open');
  await expect(page.locator(selectors.input)).toBeFocused();
});

test('loading, empty results, errors and keyboard scrolling never move the input', async ({ page }) => {
  await load(page);
  await open(page);
  const bar = await page.locator(selectors.bar).boundingBox();
  const input = page.locator(selectors.input);
  await page.evaluate(() => { window.paletteFixture.state.searchMode = 'pending'; });
  await input.fill('відео');
  await expect(page.locator('[data-resource-palette-status]')).toHaveText('Searching…');
  await expectSameBar(page, bar);
  await page.evaluate(() => window.paletteFixture.releaseSearches());
  await expect(page.locator(`${selectors.results} [role="option"]`)).toHaveCount(6);
  await expectSameBar(page, bar);

  await page.evaluate(() => { window.paletteFixture.state.searchMode = 'error'; });
  await input.fill('error');
  await expect(page.locator('[data-resource-palette-status]')).toHaveText('Search is temporarily unavailable.');
  await expectSameBar(page, bar);
  await page.evaluate(() => { window.paletteFixture.state.searchMode = 'success'; });
  await input.fill('No matching title');
  await expect(page.locator('[data-resource-palette-status]')).toHaveText('No matching resources.');
  await expectSameBar(page, bar);

  await input.fill('');
  await expect(page.locator(`${selectors.results} [role="option"]`)).toHaveCount(30);
  await input.press('ArrowUp');
  await expect.poll(() => page.locator(selectors.results).evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expectSameBar(page, bar);
  expect(await page.locator(selectors.dialog).evaluate((element) => element.scrollTop)).toBe(0);
});

test('a context is created from the Canvas section, not Strategic items', async ({ page }) => {
  await load(page);
  await open(page);
  const input = page.locator(selectors.input);
  await input.fill('Product research');
  await page.locator(selectors.create).click();
  const choice = page.locator('[data-resource-create-kind="context"]');
  await expect(choice).toHaveCount(1);
  await expect(page.locator('.resource-kind-grid.is-canvas')).toContainText('Context');
  await expect(page.locator('.resource-kind-grid.is-strategic')).not.toContainText('Context');
  await choice.click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
});

test('creation failure keeps the draft and allows retry in the same panel', async ({ page }) => {
  await load(page);
  await open(page);
  const input = page.locator(selectors.input);
  await input.fill('Retry this draft');
  await page.locator(selectors.create).click();
  const bar = await page.locator(selectors.bar).boundingBox();
  await page.evaluate(() => { window.paletteFixture.state.creationMode = 'error'; });
  await page.locator('[data-resource-create-kind="action"]').click();
  await expect(page.locator('[data-resource-palette-create-error]')).toHaveText('Could not create this resource.');
  await expect(page.locator('[data-resource-create-kind="action"]')).toBeFocused();
  await expect(input).toHaveValue('Retry this draft');
  await expectSameBar(page, bar);
  await page.evaluate(() => { window.paletteFixture.state.creationMode = 'success'; });
  await page.locator('[data-resource-create-kind="action"]').click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expectSameBar(page, bar);
});

test('closing during placement does not reopen the panel or steal focus on completion', async ({ page }) => {
  await load(page);
  await open(page);
  await page.locator(selectors.input).fill('A pending draft');
  await page.locator(selectors.create).click();
  await page.evaluate(() => { window.paletteFixture.state.placementMode = 'pending'; });
  await page.locator('[data-resource-create-kind="action"]').click();
  await expect(page.locator(selectors.input)).toBeDisabled();
  await page.locator(selectors.close).click();
  await expect(page.locator(selectors.launcher)).toBeFocused();
  await page.evaluate(() => window.paletteFixture.releasePlacements());
  await expect.poll(() => page.evaluate(() => window.paletteFixture.state.placed.length)).toBe(1);
  await expect(page.locator(selectors.dialog)).toBeHidden();
  await expect(page.locator(selectors.launcher)).toBeFocused();
});
