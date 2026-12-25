import { expect, test } from '@playwright/test';

const viewport = '[data-canvas-viewport]';
const snapshot = (page) => page.evaluate(() => window.canvasFixture.snapshot());
const frame = (page) => page.evaluate(() => new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve));
}));

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/fixtures/canvas-navigation.html');
  await expect(page.locator('.canvas-card').filter({ hasText: 'Test action' })).toBeVisible();
  await expect(page.locator('.canvas-card').filter({ hasText: 'Test thought' })).toBeVisible();
  await frame(page);
});

test('selection stays on the cards and Escape works from a focused connection port', async ({ page }) => {
  const action = page.locator('[data-item-id="a"].canvas-card-position');
  const thought = page.locator('[data-item-id="b"].canvas-card-position');
  const selected = page.locator('.is-canvas-selected');
  const port = action.locator('[data-connection-handle="top"]');
  await action.locator('.canvas-card').click();
  await expect(selected).toHaveCount(1);
  await expect(page.getByRole('toolbar', { name: 'Selected canvas items' })).toHaveCount(0);
  await expect(action.locator('[data-resize-handle]')).toBeVisible();
  await port.focus();
  await page.keyboard.press('Escape');
  await expect(selected).toHaveCount(0);
  await expect(page.locator(viewport)).toBeFocused();

  await thought.locator('.canvas-card').click();
  await action.locator('.canvas-card').click({ modifiers: ['Shift'] });
  await expect(selected).toHaveCount(2);
  await expect(page.getByRole('toolbar', { name: 'Selected canvas items' })).toHaveCount(0);
  await expect(action.locator('[data-resize-handle]')).toBeHidden();
  await page.mouse.click(800, 450);
  await expect(selected).toHaveCount(0);
  expect(await page.evaluate(() => window.canvasFixture.layoutWrites)).toEqual([]);
});

test.describe('touch selection', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('tap selects and clears without moving the camera or workspace buttons', async ({ page }) => {
    const launchers = page.locator('[data-workspace-launchers]');
    const before = await launchers.boundingBox();
    const { camera } = await snapshot(page);
    await page.locator('[data-item-id="a"].canvas-card-position .canvas-card').tap();
    await expect(page.locator('.is-canvas-selected')).toHaveCount(1);
    expect(await launchers.boundingBox()).toEqual(before);
    await page.touchscreen.tap(188, 374);
    await expect(page.locator('.is-canvas-selected')).toHaveCount(0);
    expect((await snapshot(page)).camera).toEqual(camera);
  });
});

test('real wheel pans the world, connections, grid and minimap without writing card positions', async ({ page }) => {
  const before = await snapshot(page);
  await page.mouse.move(800, 450);
  await page.mouse.wheel(83, 47);
  await expect.poll(async () => (await snapshot(page)).camera.x).toBeCloseTo(before.camera.x - 83);
  await frame(page);
  const after = await snapshot(page);
  expect(after.camera.y).toBeCloseTo(before.camera.y - 47);
  expect(after.camera.scale).toBe(before.camera.scale);
  expect(after.cards).toEqual(before.cards);
  expect(after.geometryImage).not.toBe(before.geometryImage);
  expect(after.minimapImage).not.toBe(before.minimapImage);
  expect(after.gridX).not.toBe(before.gridX);
  const ratio = await page.evaluate(() => devicePixelRatio);
  expect(after.geometry.x).toBeCloseTo(after.camera.x * ratio);
  expect(after.geometry.y).toBeCloseTo(after.camera.y * ratio);
  expect(after.geometry.scale).toBeCloseTo(after.camera.scale * ratio);
  expect(await page.evaluate(() => window.canvasFixture.layoutWrites)).toEqual([]);
  await expect.poll(async () => (await snapshot(page)).savedCamera).toEqual(after.camera);
  await page.reload();
  await expect(page.locator('.canvas-card').filter({ hasText: 'Test action' })).toBeVisible();
  expect((await snapshot(page)).camera).toEqual(after.camera);
});

test('ctrl wheel zoom stays anchored to cursor and does not change browser zoom or card coordinates', async ({ page }) => {
  const before = await snapshot(page);
  const bounds = await page.locator(viewport).boundingBox();
  const point = { x: 730, y: 420 };
  const browserScale = await page.evaluate(() => visualViewport.scale);
  await page.mouse.move(point.x, point.y);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, 100);
  await page.keyboard.up('Control');
  await expect.poll(async () => (await snapshot(page)).camera.scale).toBeLessThan(before.camera.scale);
  const after = await snapshot(page);
  expect((point.x - bounds.x - after.camera.x) / after.camera.scale)
    .toBeCloseTo((point.x - bounds.x - before.camera.x) / before.camera.scale, 2);
  expect((point.y - bounds.y - after.camera.y) / after.camera.scale)
    .toBeCloseTo((point.y - bounds.y - before.camera.y) / before.camera.scale, 2);
  expect(after.cards).toEqual(before.cards);
  expect(await page.evaluate(() => visualViewport.scale)).toBe(browserScale);
  await expect.poll(async () => (await snapshot(page)).savedCamera.scale).toBeLessThan(before.camera.scale);
});

test('focused canvas arrows pan; release and focus loss stop movement', async ({ page }) => {
  await page.locator(viewport).focus();
  const before = await snapshot(page);
  await page.keyboard.press('ArrowRight');
  expect((await snapshot(page)).camera.x).toBeLessThan(before.camera.x);
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await snapshot(page)).camera.y).toBeLessThan(before.camera.y - 30);
  await page.locator('[data-account-button]').focus();
  const stopped = await snapshot(page);
  await frame(page);
  await frame(page);
  expect((await snapshot(page)).camera).toEqual(stopped.camera);
  await page.keyboard.up('ArrowDown');
  expect((await snapshot(page)).cards).toEqual(before.cards);
  expect(await page.evaluate(() => window.canvasFixture.layoutWrites)).toEqual([]);
});

test('search dialog owns its arrows and wheel, while canvas remains unchanged', async ({ page }) => {
  await page.locator(viewport).focus();
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox');
  await expect(input).toBeFocused();
  const before = await snapshot(page);
  await input.fill('Navigation test');
  await input.press('ArrowLeft');
  await input.press('ArrowDown');
  await page.mouse.move(800, 450);
  await page.mouse.wheel(80, 120);
  await frame(page);
  expect((await snapshot(page)).camera).toEqual(before.camera);
  await expect(input).toBeFocused();
});

test('left drag still selects, right drag survives an early macOS-style menu, card drag still persists', async ({ page }) => {
  const before = await snapshot(page);
  await page.mouse.move(60, 110);
  await page.mouse.down();
  await page.mouse.move(430, 320, { steps: 4 });
  await page.mouse.up();
  expect((await snapshot(page)).camera).toEqual(before.camera);
  await expect(page.locator('.is-canvas-selected')).toHaveCount(1);

  await page.mouse.move(800, 430);
  await page.mouse.down({ button: 'right' });
  const prevented = await page.locator(viewport).evaluate((element) => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await page.mouse.move(850, 460, { steps: 3 });
  await page.mouse.up({ button: 'right' });
  const afterPan = await snapshot(page);
  expect(afterPan.camera.x).toBeCloseTo(before.camera.x + 50);
  expect(afterPan.camera.y).toBeCloseTo(before.camera.y + 30);
  expect(afterPan.cards).toEqual(before.cards);

  const card = page.locator('.canvas-card-position[data-item-id="a"] .canvas-card');
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 35, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 115, box.y + box.height / 2 + 40, { steps: 4 });
  await page.mouse.wheel(100, 100);
  expect((await snapshot(page)).camera).toEqual(afterPan.camera);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.canvasFixture.layoutWrites.length)).toBe(1);
  expect((await snapshot(page)).cards).not.toEqual(before.cards);
});

test('switching views flushes navigation before replacing the camera and leaves no running arrow loop', async ({ page }) => {
  await page.locator(viewport).focus();
  await page.keyboard.down('ArrowLeft');
  await page.locator('[data-workspace-switch]').click();
  await page.keyboard.up('ArrowLeft');
  await expect(page.locator('[data-upstream]')).toBeVisible();
  const stopped = await snapshot(page);
  await frame(page);
  expect((await snapshot(page)).camera).toEqual(stopped.camera);
  await page.locator('[data-upstream-back]').click();
  await expect(page.locator(viewport)).toBeVisible();
  const restored = (await snapshot(page)).camera;
  expect(restored.x).toBeCloseTo(stopped.savedCamera.x, 3);
  expect(restored.y).toBeCloseTo(stopped.savedCamera.y, 3);
  expect(restored.scale).toBeCloseTo(stopped.savedCamera.scale, 5);
});
