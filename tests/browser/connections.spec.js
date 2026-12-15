import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1400, height: 900 } });
const board = '/tests/browser/fixtures/membrane.html?links&scale=1';
const card = (page, id) => page.locator(`[data-item-id="item-${id}"]`);
const port = page => card(page, 0).locator('[data-connection-handle="right"]');
const bar = page => page.locator('[data-link-session]');
const count = page => page.locator('[data-link-count]');
const writes = page => page.evaluate(() => window.linkWrites);

async function start(page) {
  await card(page, 0).hover();
  await port(page).click();
  await expect(bar(page)).toBeVisible();
  await expect(count(page)).toHaveText('2');
}

test('pin once, preview on hover and toggle multiple whole cards', async ({ page }, testInfo) => {
  await page.goto(board);
  await start(page);
  await expect(page.locator('[data-resource-palette-launcher]')).toBeHidden();
  await expect(page.locator('[data-canvas-minimap]')).toBeHidden();
  await expect(page.locator('.connection-handle:visible')).toHaveCount(1);
  await expect(bar(page)).toContainText('відео на ютуб');
  await card(page, 3).hover();
  await expect(card(page, 3)).toHaveClass(/is-link-target/);
  expect(await writes(page)).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('preview.png') });
  await card(page, 3).click();
  await expect(count(page)).toHaveText('3');
  await expect(card(page, 3)).not.toHaveClass(/is-link-target/);
  await card(page, 1).click();
  await expect(count(page)).toHaveText('2');
  await page.locator('[data-link-done]').click();
  await expect(bar(page)).toBeHidden();
  await expect(page.locator('[data-resource-palette-launcher]')).toBeVisible();
  await expect(page.locator('[data-canvas-minimap]')).toBeVisible();
  expect((await writes(page)).at(-1).targetItemIds).toEqual(['item-2', 'item-3']);
  expect(await page.evaluate(() => window.layoutWrites)).toEqual([]);
});

async function dragTo(page, target) {
  await card(page, 0).hover();
  await port(page).hover();
  await page.mouse.down();
  const box = await target.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
}

test('drag adds one link, ignores duplicates and Shift keeps the origin pinned', async ({ page }) => {
  await page.goto(board);
  await dragTo(page, card(page, 1));
  await page.mouse.up();
  expect(await writes(page)).toEqual([]);
  await dragTo(page, card(page, 3));
  await expect(card(page, 3)).toHaveClass(/is-link-target/);
  await page.mouse.up();
  await expect(bar(page)).toBeHidden();
  expect((await writes(page))[0].targetItemIds).toEqual(['item-1', 'item-2', 'item-3']);
  await dragTo(page, card(page, 3));
  await page.keyboard.down('Shift');
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(bar(page)).toBeVisible();
  await expect(count(page)).toHaveText('3');
  await page.keyboard.press('Enter');
  await expect(bar(page)).toBeHidden();
  expect(await writes(page)).toHaveLength(1);
});

test('Escape cancels a drag; dropping on space opens related creation without writing', async ({ page }) => {
  await page.goto(board);
  await dragTo(page, card(page, 3));
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(card(page, 3)).not.toHaveClass(/is-link-target/);
  await expect(page.locator('.creation-menu')).toHaveCount(0);
  await card(page, 0).hover();
  await port(page).hover();
  await page.mouse.down();
  await page.mouse.move(650, 200, { steps: 3 });
  await expect.poll(() => page.locator('[data-geometry-canvas]').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(635, 190, 20, 20).data;
    return data.some((value, i) => i % 4 === 1 && value > 200 && data[i + 2] > 170);
  })).toBe(true);
  await page.mouse.up();
  await expect(page.locator('.creation-menu')).toHaveAttribute('aria-label', 'Create related');
  await expect(page.locator('.creation-menu')).toContainText('Add existing…');
  await page.keyboard.press('Escape');
  expect(await writes(page)).toEqual([]);
  expect(await page.evaluate(() => window.layoutWrites)).toEqual([]);
});

test('latest edit stays painted after Done while several writes are pending', async ({ page }) => {
  await page.goto(board);
  await page.evaluate(() => {
    window.holdLinks = new Promise(resolve => { window.release = resolve; });
  });
  await start(page);
  await card(page, 3).click();
  await card(page, 1).click();
  await card(page, 2).click();
  await expect(count(page)).toHaveText('1');
  await page.locator('[data-link-done]').click();
  await page.mouse.move(50, 760);
  const middleWire = () => page.locator('[data-geometry-canvas]').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(620, 430, 80, 40).data;
    return data.some((value, i) => i % 4 === 3 && value > 100);
  });
  await expect.poll(middleWire).toBe(false);
  expect(await writes(page)).toHaveLength(1);
  await page.evaluate(() => window.release());
  await expect(page.locator('[data-connection-saving]')).toHaveCount(0);
  expect((await writes(page)).at(-1)).toEqual({
    sourceItemId: 'item-0', targetItemIds: ['item-3'], baseRevision: 2,
  });
  await expect.poll(middleWire).toBe(false);
});

test('server error restores targets; right pan and zoom keep the session', async ({ page }) => {
  await page.goto(board + '&rejectLinks');
  await start(page);
  await card(page, 3).click();
  await expect(page.locator('[data-canvas-action-message]')).toHaveText('Links failed');
  await expect(count(page)).toHaveText('2');
  await expect(card(page, 3)).toHaveAttribute('aria-pressed', 'false');
  const before = await port(page).boundingBox();
  await page.mouse.move(700, 500);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(755, 525, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await expect.poll(async () => (await port(page).boundingBox()).x).toBeGreaterThan(before.x);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, 100);
  await page.keyboard.up('Control');
  await expect(page.locator('[data-canvas-zoom]')).not.toHaveText('100%');
  expect((await port(page).boundingBox()).width).toBeCloseTo(28, 1);
  await expect(bar(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bar(page)).toBeHidden();
});

test('light canvas at low zoom: ports and keyboard target selection', async ({ page }, testInfo) => {
  await page.goto(board.replace('scale=1', 'scale=.47'));
  const account = page.locator('[data-account-button]');
  await account.click();
  await page.locator('[data-theme-value="light"]').click();
  await account.click();
  await card(page, 0).hover();
  await expect(card(page, 0).locator('.connection-handle')).toHaveCount(4);
  expect((await port(page).boundingBox()).width).toBeCloseTo(28, 1);
  const openButton = card(page, 0).locator('[data-card-open]');
  const open = await openButton.boundingBox();
  const handle = await port(page).boundingBox();
  expect(open.x + open.width).toBeLessThan(handle.x);
  await port(page).press('Enter');
  await card(page, 3).hover();
  await expect(card(page, 3)).toHaveClass(/is-link-target/);
  await page.screenshot({ path: testInfo.outputPath('light.png') });
  await card(page, 3).press('Space');
  await expect(count(page)).toHaveText('3');
  await page.keyboard.press('Escape');
  await expect(bar(page)).toBeHidden();
});
