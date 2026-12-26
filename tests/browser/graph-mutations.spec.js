import { expect, test } from '@playwright/test';
import { calls, fixture, kind, node, pick, title } from './graph-helpers.js';

for (const fromCards of [true, false]) {
  const route = fromCards ? '?view=action&root=site' : '?view=dependencies&action=site';
  test('a pending write settles before leaving ' + route + ' and reading the other view', async ({ page }) => {
    await page.goto(fixture + route);
    await expect(node(page, 'site')).toBeVisible();
    await page.evaluate(() => { window.graphFixture.holdWrites = true; });
    await pick(page, 'Ідеї');
    await kind(page, 'decomposition').click();
    await page.waitForFunction(() => !!window.graphFixture.releaseWrite);
    await page.locator('#dep-back').click();
    if (fromCards) await page.locator('[data-dependencies-launcher]').click();
    else {
      const card = page.locator('[data-item-id=card]');
      await card.hover();
      await card.locator('[data-card-open]').click();
    }
    await expect(page.locator('#dep-empty')).toContainText('Завантаження');
    const graphCalls = async () => (await calls(page)).filter(([key]) => key.startsWith('/actions/'));
    expect(await graphCalls()).toHaveLength(2);
    await page.evaluate(() => window.graphFixture.releaseWrite());
    // The global overview selects a blocked action by default, not the previous card.
    if (fromCards) await node(page, 'site').click();
    await expect(title(page)).toHaveText('Запустити сайт');
    await expect(page.locator('#dep-details')).toContainText('Ідеї для блогу');
    await expect(node(page, 'free')).toBeVisible();
    expect((await graphCalls()).map(([, method]) => method)).toEqual(['GET', 'POST', 'GET']);
  });
}
