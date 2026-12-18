import { expect, test } from '@playwright/test';

const url = '/tests/browser/fixtures/context-navigator.html';
const launcher = '.context-navigator__launcher';
const dialog = '.context-navigator__dialog';
const panel = '.context-navigator__panel';
const input = '.context-navigator__search input';
const viewport = '[data-canvas-viewport]';
const snapshot = (page) => page.evaluate(() => window.contextFixture.snapshot());

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(url);
  await expect(page.locator('.canvas-card').filter({ hasText: 'Work on Automation' })).toBeVisible();
  await expect(page.locator(launcher)).toBeEnabled();
});

test('old shortcuts open the same contexts after upgrade without breaking copy', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.removeItem('actions:context-navigator:v1:context-test:context-board');
    localStorage.setItem('actions:vector-navigator:v1:context-test:context-board',
      JSON.stringify({ version: 1, slots: ['v7', null, 'v4', null, null, null] }));
  });
  await page.reload();
  await expect(page.locator(launcher)).toContainText('Contexts');
  await expect(page.locator(launcher).locator('kbd')).toHaveText('C');
  await page.locator(viewport).focus();
  for (const key of ['Control+c', 'Meta+c', 'v']) {
    await page.keyboard.down(key.split('+')[0]);
    if (key.includes('+')) await page.keyboard.down('c');
    await expect(page.locator(dialog)).not.toBeVisible();
    if (key.includes('+')) await page.keyboard.up('c');
    await page.keyboard.up(key.split('+')[0]);
  }
  await page.locator(launcher).click();
  await expect(page.locator('[data-slot="0"]')).toContainText('Writing');
  await expect(page.locator('[data-slot="2"]')).toContainText('Product');
});

test('C tap cancels; hold-and-point jumps once and Back restores the exact camera', async ({ page }) => {
  const before = await snapshot(page);
  await page.locator(viewport).focus();
  await page.mouse.move(640, 450);
  await page.keyboard.press('c');
  await expect(page.locator(dialog)).not.toBeVisible();
  expect((await snapshot(page)).camera).toEqual(before.camera);
  await page.keyboard.down('c');
  await expect(page.locator(panel)).toHaveAttribute('data-list', 'false');
  const box = await page.locator(panel).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 76);
  await expect(page.locator('[data-slot="0"]')).toHaveClass(/is-selected/);
  await page.keyboard.up('c');
  await expect(page.locator(dialog)).not.toBeVisible();
  const after = await snapshot(page);
  expect(after.camera).not.toEqual(before.camera);
  // CSS matrix serialization rounds translation; stored camera keeps full precision.
  expect(after.saved.x).toBeCloseTo(after.camera.x, 2);
  expect(after.saved.y).toBeCloseTo(after.camera.y, 2);
  expect(after.saved.scale).toBeCloseTo(after.camera.scale, 5);
  expect(after.cards).toEqual(before.cards);
  await page.locator(launcher).click();
  await page.getByRole('button', { name: 'Back to previous canvas view' }).click();
  expect((await snapshot(page)).camera).toEqual(before.camera);
  expect(await page.evaluate(() => window.contextFixture.writes)).toEqual([]);
});

test('search latches a held menu, reaches unpinned contexts, and never saves item layout', async ({ page }) => {
  const before = await snapshot(page);
  await page.locator(viewport).focus();
  await page.mouse.move(640, 450);
  await page.keyboard.down('c');
  await page.locator(input).click();
  await page.keyboard.up('c');
  await expect(page.locator(dialog)).toBeVisible();
  await page.locator(input).fill('writing');
  await expect(page.locator('[data-context-id]')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator(dialog)).not.toBeVisible();
  expect((await snapshot(page)).camera.x).toBeLessThan(-3000);
  expect((await snapshot(page)).cards).toEqual(before.cards);
  expect(await page.evaluate(() => window.contextFixture.writes)).toEqual([]);
});

test('Escape preserves canvas selection; Ctrl+K transfers ownership to resource search', async ({ page }) => {
  await page.locator('.canvas-card-position[data-item-id="a0"]').click();
  await expect(page.locator('.canvas-card-position[data-item-id="a0"]')).toHaveClass(/is-canvas-selected/);
  await page.locator(launcher).click();
  await page.locator(input).click();
  await page.keyboard.press('Escape');
  await expect(page.locator(dialog)).not.toBeVisible();
  await expect(page.locator('.canvas-card-position[data-item-id="a0"]')).toHaveClass(/is-canvas-selected/);
  await page.locator(launcher).click();
  await page.keyboard.press('Control+k');
  await expect(page.locator(dialog)).not.toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('active right pan rejects C and keeps macOS early contextmenu suppression', async ({ page }) => {
  const before = await snapshot(page);
  await page.mouse.move(600, 650);
  await page.mouse.down({ button: 'right' });
  const prevented = await page.locator(viewport).evaluate((element) => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await page.keyboard.press('c');
  await expect(page.locator(dialog)).not.toBeVisible();
  await page.mouse.move(700, 700, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  expect((await snapshot(page)).camera).not.toEqual(before.camera);
  expect((await snapshot(page)).cards).toEqual(before.cards);
  await page.locator(launcher).click();
  await page.keyboard.press('Escape');
  await page.locator(viewport).focus();
  const settled = await snapshot(page);
  await page.keyboard.press('ArrowRight');
  expect((await snapshot(page)).camera.x).toBeLessThan(settled.camera.x);
});

test('active card drag and held arrows cannot be interrupted by C', async ({ page }) => {
  const card = page.locator('.canvas-card-position[data-item-id="a0"]');
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 80, box.y + 35);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 70, { steps: 4 });
  await page.keyboard.press('c');
  await expect(page.locator(dialog)).not.toBeVisible();
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.contextFixture.writes.length)).toBe(1);
  await page.locator(viewport).focus();
  await page.keyboard.down('ArrowDown');
  await page.keyboard.press('c');
  await expect(page.locator(dialog)).not.toBeVisible();
  await page.keyboard.up('ArrowDown');
});

test('pins use explicit replacement and persist across reloads without navigation', async ({ page }) => {
  const before = await snapshot(page);
  await page.locator(launcher).click();
  await page.locator(input).click();
  await page.locator(input).fill('Writing');
  await page.getByRole('button', { name: 'Pin Writing', exact: true }).click();
  await expect(page.locator('[data-replace]')).toHaveCount(6);
  await page.locator('[data-replace="2"]').click();
  expect((await snapshot(page)).camera).toEqual(before.camera);
  await page.reload();
  await expect(page.locator(launcher)).toBeEnabled();
  await page.locator(launcher).click();
  await expect(page.locator('[data-slot="2"]')).toHaveText('Writing');
});

for (const theme of ['dark', 'light']) {
  test(`${theme} menu fits at screen edges and remains independent of canvas scale`, async ({ page }, testInfo) => {
    await page.goto(`${url}?theme=${theme}`);
    await expect(page.locator(launcher)).toBeEnabled();
    await page.locator(viewport).focus();
    await page.mouse.move(1270, 880);
    await page.keyboard.down('c');
    const box = await page.locator(panel).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1280);
    expect(box.y + box.height).toBeLessThanOrEqual(900);
    expect(box.width).toBe(520);
    await page.screenshot({ path: testInfo.outputPath(`${theme}-navigator.png`) });
    await page.keyboard.up('c');
    await expect(page.locator(dialog)).not.toBeVisible();
    await page.mouse.move(500, 700);
    await page.mouse.wheel(0, 100);
    await expect.poll(async () => (await snapshot(page)).camera.y).not.toBe(0);
  });
}

test('mobile click mode offers the full list and respects screen bounds', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(launcher).click();
  await expect(page.locator(panel)).toHaveAttribute('data-list', 'true');
  await expect(page.locator(input)).toBeFocused();
  const box = await page.locator(panel).boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await page.locator(input).fill('Empty');
  await page.keyboard.press('Enter');
  await expect(page.locator(dialog)).not.toBeVisible();
  expect((await snapshot(page)).camera.x).toBeGreaterThan(0);
});

test('clear uses the shared icon style and returning focus to the launcher does not disable C', async ({ page }) => {
  await page.locator(launcher).click();
  await page.locator(input).click();
  await page.locator(input).fill('writing');
  await page.getByRole('button', { name: 'Clear context search' }).click();
  await expect(page.locator(input)).toHaveValue('');
  await expect(page.locator(input)).toBeFocused();
  await expect(page.locator('[data-context-id]')).toHaveCount(9);
  await page.keyboard.press('Escape');
  await expect(page.locator(launcher)).toBeFocused();
  await page.mouse.move(640, 450);
  await page.keyboard.down('c');
  await expect(page.locator(dialog)).toBeVisible();
  await page.keyboard.up('c');
  await expect(page.locator(dialog)).not.toBeVisible();
});

test('default factory works without navigator; deactivation leaves no modal or keyboard trap', async ({ page }) => {
  await page.locator(launcher).click();
  await page.evaluate(() => window.contextFixture.deactivate());
  await expect(page.locator(dialog)).not.toBeVisible();
  await expect(page.locator(launcher)).not.toBeVisible();
  await page.goto(`${url}?without`);
  await expect(page.locator('.canvas-card').filter({ hasText: 'Work on Automation' })).toBeVisible();
  await expect(page.locator('.context-navigator')).toHaveCount(0);
  await page.locator(viewport).focus();
  await page.keyboard.press('c');
  const before = await snapshot(page);
  await page.keyboard.press('ArrowRight');
  expect((await snapshot(page)).camera.x).toBeLessThan(before.camera.x);
});
