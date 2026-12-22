import { test, expect } from '@playwright/test';
import { THOUGHT_KINDS } from '../../src/domain/thought-kinds.js';

test.use({ viewport: { width: 1400, height: 900 } });

const thoughtsPage = '/tests/browser/fixtures/membrane.html?thoughts';
const thought = (page, kind) => page.locator(`[data-knowledge-kind="${kind}"] .membrane-node`);

for (const mode of ['glass', 'fallback']) {
  test(`requirement ticket: ${mode} in both themes`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 820 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.text().includes('Using 2D glass:')) errors.push(message.text());
    });
    await page.goto('/tests/browser/fixtures/membrane.html?ticket&scale=1&' + mode);
    const card = page.locator('[data-lens="ticket"] .membrane-node');
    await expect(card).toHaveAttribute('data-material', 'ice');
    await expect(card.locator('.membrane-label')).toHaveText('Вимога');
    await expect(card.locator('.ticket-stub svg')).toBeVisible();
    await expect(card.locator('.membrane-title')).toHaveText('Результат видно в перші 3 секунди');
    const before = await card.boundingBox();
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') {
        await page.locator('[data-account-button]').click();
        await page.getByRole('radio', { name: 'Use light appearance' }).click();
        await page.locator('[data-account-button]').click();
        await page.mouse.move(10, 10);
      }
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const accent = theme === 'dark' ? 'rgb(188, 228, 250)' : 'rgb(36, 100, 134)';
      await expect(card.locator('.membrane-label')).toHaveCSS('color', accent);
      await expect(card.locator('.ticket-stub svg')).toHaveCSS('color', accent);
      expect(await card.boundingBox()).toEqual(before);
      const hits = await card.evaluate(el => {
        const box = el.getBoundingClientRect();
        const seam = el.querySelector('.ticket-stub').getBoundingClientRect().right;
        const hit = (x, y) => el.contains(document.elementFromPoint(x, y));
        return [hit(seam, box.top + 6), hit(seam, box.bottom - 6),
          hit(seam, box.top + 20), hit(seam - 36, box.top + 6)];
      });
      expect(hits).toEqual([false, false, true, true]);
      await page.screenshot({ path: testInfo.outputPath(theme + '.png') });
    }
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => window.layoutWrites)).toEqual([]);
  });

  test(`thought styles: ${mode} in both themes`, async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.text().includes('Using 2D glass:')) errors.push(message.text());
    });
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto(thoughtsPage + '&' + mode);
    await page.locator('[data-toggle-minimap]').click();
    for (const kind of THOUGHT_KINDS) {
      const card = thought(page, kind);
      await expect(card).toBeInViewport();
      await expect(card.locator('.membrane-title')).toHaveCSS('font-size', '30px');
      await expect(card.getByRole('img')).toHaveCount(1);
    }
    await expect(page.locator('.membrane-node[data-layout="free"]')).toHaveCount(3);
    await expect(page.locator('.membrane-node[data-layout="source"]')).toHaveCount(3);
    await expect(page.locator('.membrane-node[data-shape="capsule"]')).toHaveCount(3);
    await expect(thought(page, 'quote').locator('blockquote')).toHaveCSS('font-style', 'italic');
    await expect(thought(page, 'link').locator('.membrane-domain')).toHaveText('studio.youtube.com');
    const bounds = () => page.locator('.membrane-node').evaluateAll(nodes =>
      nodes.map(node => node.getBoundingClientRect().toJSON()));
    const before = await bounds();
    await page.screenshot({ path: testInfo.outputPath('dark.png') });
    await page.locator('[data-account-button]').click();
    await page.getByRole('radio', { name: 'Use light appearance' }).click();
    await page.locator('[data-account-button]').click();
    await page.mouse.move(10, 10);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await bounds()).toEqual(before);
    await page.screenshot({ path: testInfo.outputPath('light.png') });
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => window.layoutWrites)).toEqual([]);
  });
}

test('a membrane link opens its URL without moving or editing the thought', async ({ page, context }) => {
  const url = 'https://studio.youtube.com/analytics';
  await context.route(url, route => route.fulfill({ contentType: 'text/html', body: 'Analytics' }));
  await page.goto(thoughtsPage);
  const card = thought(page, 'link');
  const popup = page.waitForEvent('popup');
  await card.getByRole('link', { name: 'Аналітика каналу' }).click();
  const tab = await popup;
  await expect(tab).toHaveURL(url);
  await tab.close();
  await expect(page.locator('[data-resource-editor-backdrop]')).toBeHidden();
  expect(await page.evaluate(() => window.layoutWrites)).toEqual([]);
});

test('switching a result to a quote replaces the glass and moves its wire without reloading', async ({ page }) => {
  await page.goto(thoughtsPage);
  const card = page.locator('[data-item-id="item-7"]');
  await expect(card).toHaveAttribute('data-lens', 'capsule');
  const before = await card.boundingBox();
  // The only wire above this node comes down from the hypothesis.
  const wireX = () => page.locator('[data-geometry-canvas]').evaluate((canvas, rect) => {
    const data = canvas.getContext('2d').getImageData(rect.x, rect.y - 6, rect.width, 1).data;
    const alphaIndex = data.findIndex((value, i) => i % 4 === 3 && value > 180);
    return Math.floor(alphaIndex / 4);
  }, before);
  await expect.poll(wireX).toBeGreaterThan(0);
  const first = await wireX();
  await card.dblclick();
  await page.locator('.thought-kind-picker__trigger').click();
  await page.locator('[data-thought-kind="quote"]').click();
  await page.locator('[data-resource-editor-save]').click();
  await expect(card).toHaveAttribute('data-lens', 'text');
  await expect(card.locator('blockquote')).toContainText('Утримання зросло');
  expect((await card.boundingBox()).width).toBeLessThan(before.width);
  await expect.poll(async () => {
    const next = await wireX();
    return next > 0 && next < first - 10;
  }).toBe(true);
  expect(await page.evaluate(() => window.layoutWrites)).toEqual([]);
});

for (const scale of [.3, 1]) {
  test(`thought cards: drag a source at ${scale * 100}% zoom`, async ({ page }) => {
    await page.goto(thoughtsPage + '&scale=' + scale);
    await expect(page.locator('[data-canvas-zoom]')).toHaveText(scale * 100 + '%');
    const card = thought(page, 'excerpt');
    const before = await card.boundingBox();
    const x = before.x + before.width / 2, y = before.y + before.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 32, y + 20, { steps: 4 });
    const expectedX = Math.round(((x + 32 - 90) / scale) / 15) * 15;
    await expect.poll(async () => {
      const box = await card.boundingBox();
      return box.x + box.width / 2;
    }).toBeCloseTo(90 + expectedX * scale, 1);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => window.layoutWrites[0]?.changes[0])).toMatchObject({
      x: expectedX, positionAnchor: 'center',
    });
  });
}

test('narrow viewport keeps navigation and search accessible', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/tests/browser/fixtures/membrane.html');
  await expect(page.locator('[data-lens="arrow"]')).toBeVisible();
  await expect(page.locator('.context-shortcuts')).toHaveCount(0);
  await expect(page.locator('.context-navigator__launcher')).toBeVisible();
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
  const target = page.locator('[data-item-id="item-1"]');
  await source.hover();
  await source.locator('[data-connection-handle="top"]').click();
  await expect(target).toHaveAttribute('aria-pressed', 'true');
  const hasWire = () => page.locator('[data-geometry-canvas]').evaluate(canvas => {
    // Between the first action and question, inside the otherwise empty context.
    const data = canvas.getContext('2d').getImageData(165, 312, 120, 10).data;
    return data.some((value, i) => i % 4 === 3 && value > 200);
  });
  await expect.poll(hasWire).toBe(true);
  await target.click();
  await expect(target).toHaveAttribute('aria-pressed', 'false');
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

test('real board: typed nodes, theme, drag and context navigation without a pinned bar', async ({ page }, testInfo) => {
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
  await expect(page.locator('.context-shortcuts')).toHaveCount(0);
  const launcher = page.locator('.context-navigator__launcher');
  await launcher.click();
  const search = page.getByRole('searchbox', { name: 'Find a context' });
  await search.fill('Розвиток');
  await search.press('Enter');
  await expect(action).not.toBeInViewport();
  await launcher.click();
  await search.fill('Upwork');
  await search.press('Enter');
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
