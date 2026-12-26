import { expect, test } from '@playwright/test';
import { calls, title, node, fixture } from './graph-helpers.js';

test('action opens its resource, not the placement ID; Back returns to the canvas', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  const card = page.locator('[data-item-id=card]');
  await card.hover();
  await card.locator('[data-card-open]').click();
  await expect(page).toHaveURL(/view=action&root=site$/);
  await expect(title(page)).toHaveText('Запустити сайт');
  await expect(node(page, 'site')).toBeInViewport();
  await page.goBack();
  await expect(card).toBeVisible();
  await expect(page.locator('[data-dependencies]')).toBeHidden();
});

for (const mode of ['decomposition', 'sequence']) {
  test(mode + ' legacy placement resolves to a graph URL without a history loop', async ({ page }) => {
    await page.goto('/tests/browser/fixtures/dependencies.html?view=' + mode + '&item=card');
    await expect(page).toHaveURL(/view=action&root=site$/);
    await expect(node(page, 'site')).toHaveAttribute('aria-pressed', 'true');
    expect((await calls(page)).map(([path]) => path)).toEqual(['canvas', '/actions/graph/']);
  });
}

test('only an explicit branch opens cards; selection, reload and Back retain the correct root', async ({ page }) => {
  await page.goto(fixture + '?view=action&root=site');
  await node(page, 'content').click();
  await expect(page).toHaveURL(/view=action&root=site&action=content$/);
  await page.reload();
  await expect(node(page, 'site')).toBeVisible();
  await expect(node(page, 'content')).toHaveAttribute('aria-pressed', 'true');
  await expect(node(page, 'copy')).toHaveCount(0);
  await node(page, 'content').dblclick();
  await expect(page).toHaveURL(/view=action&root=content$/);
  await expect(node(page, 'copy')).toBeVisible();
  await page.goBack();
  await expect(node(page, 'site')).toBeVisible();
  await expect(node(page, 'copy')).toHaveCount(0);
  await expect(node(page, 'content')).toHaveAttribute('aria-pressed', 'true');
});

test('missing roots do not expose the full graph, stale selection falls back to root', async ({ page }) => {
  for (const route of ['?view=action&root=removed', '?view=sequence&item=removed']) {
    await page.goto(fixture + route);
    await expect(page.locator('#dep-empty')).toContainText('Дію не знайдено');
    await expect(page.locator('#dep-nodes [data-node-id]')).toHaveCount(0);
    await expect(page.locator('#dep-query')).toHaveCount(0);
  }
  await page.goto(fixture + '?view=action&root=site&action=ads');
  await expect(page).toHaveURL(/view=action&root=site$/);
  await expect(node(page, 'site')).toHaveAttribute('aria-pressed', 'true');
  await expect(node(page, 'ads')).toHaveCount(0);
});

test('opening a card and returning to the orbital overview keeps the two cameras separate', async ({ page }) => {
  await page.goto(fixture + '?view=dependencies&action=site');
  const initial = await page.locator('#dep-scale').innerText();
  await page.locator('#dep-plus').click();
  await expect(page.locator('#dep-scale')).not.toHaveText(initial);
  const scale = await page.locator('#dep-scale').innerText();
  await expect.poll(() => page.evaluate(() => Math.round(history.state?.dependencies?.camera.zoom * 100) + '%')).toBe(scale);
  await page.locator('#dep-back').click();
  const card = page.locator('[data-item-id=card]');
  await card.hover();
  await card.locator('[data-card-open]').click();
  await expect(node(page, 'site')).toBeVisible();
  await expect.poll(() => page.evaluate(() => history.state?.action?.camera.layout)).toBe('cards');
  await page.goBack();
  await expect(card).toBeVisible();
  await page.goBack();
  await expect(page.locator('#dep-scale')).toHaveText(scale);
  await expect(page.locator('#dep-nodes button')).toHaveCount(13);
  await expect(page.locator('#dep-glass')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#dep-query')).toBeVisible();
  await expect(node(page, 'site')).toHaveAttribute('aria-pressed', 'true');
});
