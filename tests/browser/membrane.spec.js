import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1400, height: 900 } });

test('narrow viewport keeps navigation and search accessible', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/tests/browser/fixtures/membrane.html');
  await expect(page.locator('[data-lens="arrow"]')).toBeVisible();
  await expect(page.locator('.vector-shortcuts')).toBeHidden();
  const search = await page.locator('[data-resource-palette-launcher]').boundingBox();
  const upstream = await page.locator('[data-workspace-switch]').boundingBox();
  const hud = await page.locator('[data-navigation-hud]').boundingBox();
  expect(upstream.y + upstream.height).toBeLessThan(search.y);
  expect(upstream.x + upstream.width).toBeLessThan(hud.x);
  expect(hud.y + hud.height).toBeLessThan(search.y);
  await expect(page.locator('.topbar > button')).toHaveCount(0);
  const account = page.locator('[data-account-button]');
  expect((await account.boundingBox()).x).toBeGreaterThan(300);
  await account.click();
  await page.getByRole('radio', { name: 'Use light appearance' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('radio', { name: 'Use dark appearance' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('removing and restoring a wire repaints its pixels immediately', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/membrane.html');
  const source = page.locator('[data-item-id="item-0"]');
  const target = page.locator('[data-item-id="item-1"] .connection-button');
  await source.hover();
  await source.locator('.connection-button').click();
  await expect(target).toHaveAttribute('title', 'Remove connection');
  const hasWire = () => page.locator('[data-geometry-canvas]').evaluate(canvas => {
    // Between the first action and question, inside the otherwise empty vector.
    const data = canvas.getContext('2d').getImageData(165, 312, 120, 10).data;
    return data.some((value, i) => i % 4 === 3 && value > 200);
  });
  await expect.poll(hasWire).toBe(true);
  await target.click();
  await expect(target).toHaveAttribute('title', 'Add connection');
  await expect.poll(hasWire).toBe(false);
  await target.click();
  await page.keyboard.press('Escape');
  await expect.poll(hasWire).toBe(true);
});

test('create an independent motive in the palette at 47% zoom', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/membrane.html');
  await expect(page.locator('[data-lens="ellipse"]')).toHaveCount(4);
  await page.locator('[data-resource-palette-launcher]').click();
  const input = page.locator('[data-resource-palette-input]');
  await input.fill('Протестувати попит');
  await input.press('Enter');
  await page.locator('[data-resource-create-kind="motive"]').click();
  const created = page.locator('[data-item-id="new"][data-card-type="motive"]');
  await expect(created).toHaveAttribute('data-lens', 'ellipse');
  await expect(created).toContainText('Протестувати попит');
  await expect(input).toHaveValue('');
});

test('real board: typed nodes, theme, drag and pinned vectors', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.text().includes('Using 2D glass:')) errors.push(message.text());
  });
  await page.goto('/tests/browser/fixtures/membrane.html');
  await expect(page.locator('[data-lens="hexagon"]')).toHaveCount(4);
  await expect(page.locator('[data-lens="ellipse"]')).toHaveCount(4);
  await expect(page.locator('[data-lens="text"]')).toHaveCount(9);
  const action = page.locator('[data-lens="arrow"]');
  await expect(action.locator('.membrane-content')).toHaveText('Бідитися на Upwork');
  const before = await action.boundingBox();
  await page.screenshot({path: testInfo.outputPath('dark.png')});
  await page.locator('[data-account-button]').click();
  await page.getByRole('radio', { name: 'Use light appearance' }).click();
  await page.locator('[data-account-button]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.mouse.move(10, 10);
  await page.screenshot({path: testInfo.outputPath('light.png')});
  expect(await action.boundingBox()).toEqual(before);
  await action.dragTo(action, {targetPosition: { x: before.width / 2 + 40, y: before.height / 2 }});
  await expect.poll(() => page.evaluate(() => window.layoutWrites.length)).toBeGreaterThan(0);
  expect((await action.boundingBox()).x).toBeGreaterThan(before.x + 30);
  const tabs = page.locator('.vector-shortcuts');
  await tabs.getByText('Розвиток').click();
  await expect(action).not.toBeInViewport();
  await tabs.getByText('Upwork').click();
  await expect(action).toBeInViewport();
  expect(errors).toEqual([]);
});

test('2D fallback: edit motive, open decomposition and return without stale lenses', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/tests/browser/fixtures/membrane.html?fallback');
  const motive = page.locator('[data-lens="ellipse"]').filter({ hasText: 'Від $200' });
  await expect(motive).toBeVisible();
  const before = await motive.boundingBox();
  await motive.dblclick();
  await expect(page.locator('[data-resource-editor-heading]')).toHaveText('Edit Motive');
  await page.locator('[data-resource-editor-input]').fill('Знайти першого клієнта з автоматизації');
  await page.locator('[data-resource-editor-save]').click();
  const changed = page.locator('[data-lens="ellipse"]').filter({ hasText: 'першого клієнта' });
  await expect(changed).toBeVisible();
  expect((await changed.boundingBox()).height).toBeGreaterThan(before.height);
  const action = page.locator('[data-lens="arrow"]');
  await action.hover();
  await action.locator('[data-card-open]').click();
  await expect(page.locator('[data-decomposition-back]')).toBeVisible();
  await expect(page.locator('.glass-canvas')).toBeHidden();
  await expect(page.locator('.membrane-node')).toHaveCount(0);
  await page.locator('[data-open-sequence]').click();
  await expect(page.locator('[data-structured-view-title]')).toHaveText('Sequence');
  await expect(page.locator('.glass-canvas')).toBeHidden();
  await page.locator('[data-decomposition-back]').click();
  await expect(changed).toBeVisible();
  await expect(page.locator('.glass-canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
