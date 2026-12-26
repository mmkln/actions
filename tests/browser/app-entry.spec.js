import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });

const tokenKey = 'actions:refresh-token:v1';
const items = [
  { id: 'a', kind: 'thought', x: 208, y: 244 },
  { id: 'b', kind: 'requirement', x: 590, y: 515 },
  { id: 'c', kind: 'action', x: 1040, y: 395, width: 360, height: 168 },
  { id: 'd', kind: 'thought', x: 590, y: 205 },
  { id: 'e', kind: 'thought', x: 208, y: 560 },
].map(item => ({ ...item, context_item_id: 'context', resource_id: item.id }));
items.push({ id: 'context', kind: 'context', x: 0, y: 0, resource_id: 'context' });
const board = {
  id: 'board', geometry_version: 2, revision: 1, items,
  connections: [['d', 'c'], ['a', 'd'], ['e', 'b'], ['b', 'c']].map(([from, to], i) => ({
    kind: 'related', source_item_id: from, target_item_id: to, id: 'wire-' + i,
  })),
};
const titles = ['Як втримати увагу?', 'Показати результат за 3 секунди', 'Записати перше відео',
  'Результат на старті втримає увагу', 'Початок важливий', 'Контент'];

async function withSession(page, { identity, canvas, catalog } = {}) {
  await page.addInitScript(key => {
    localStorage.setItem(key, 'fixture');
    localStorage.setItem('actions:canvas-camera:v1:entry', JSON.stringify({ x: 5, y: 15, scale: 1 }));
  }, tokenKey);
  const api = [];
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname.split('/api/v1')[1];
    api.push(path);
    switch (path) {
      case '/auth/token/refresh/': return route.fulfill({ json: { access: 'session' } });
      case '/auth/sso/me/':
        await identity;
        return route.fulfill({ json: { user: { id: 'entry', email: 'm@example.test' } } });
      case '/canvas/':
        await canvas;
        return route.fulfill({ json: board });
      case '/catalog/resolve/':
        await catalog;
        return route.fulfill({ json: { results: items.map(({ kind, resource_id }, i) => ({
          kind, resource_id, title: titles[i], knowledge_kind: ['question', null, null, 'hypothesis', 'thought'][i],
        })) } });
      case '/auth/token/blacklist/': return route.fulfill({ json: {} });
      default: return route.fulfill({ json: { results: [] } });
    }
  });
  return api;
}

test('guest sees a local example and only the Majom sign-in, even on mobile', async ({ page }, info) => {
  const calls = [];
  await page.route('**/api/v1/**', route => {
    calls.push(route.request().url());
    return route.fulfill({ body: 'SSO' });
  });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Увійти з Majom ID' });
  await expect(button).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(1);
  await expect(page.locator('.guest-preview .membrane-node')).toHaveCount(4);
  await expect(page.locator('.guest-preview .card-controls')).toHaveCount(0);
  for (const [width, height] of [[1440, 900], [390, 844], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    if (width === 1024) await page.emulateMedia({ colorScheme: 'light' });
    await expect(button).toBeInViewport();
    for (const title of await page.locator('.guest-preview .membrane-title').all()) {
      await expect(title).toBeInViewport({ ratio: .99 });
    }
    await page.screenshot({ path: info.outputPath('guest-' + width + '.png') });
  }
  expect(calls).toEqual([]);
  await button.click();
  await expect(page).toHaveURL(/auth\/sso\/login\/\?return_to=/);
});

test('restore, geometry, then content: no login flash or card remount', async ({ page }, info) => {
  const identity = Promise.withResolvers(), canvas = Promise.withResolvers(), catalog = Promise.withResolvers();
  await withSession(page, { identity: identity.promise, canvas: canvas.promise, catalog: catalog.promise });
  await page.goto('/');
  const guest = page.locator('[data-guest-landing]');
  const tools = page.locator('[data-workspace-launchers]');
  await expect(page.locator('[data-session-backdrop]')).toBeVisible();
  await expect(guest).toBeHidden();
  await expect(page.locator('.context-navigator__launcher')).toBeHidden();
  identity.resolve();
  await expect(page.locator('[data-account-button]')).toBeVisible();
  await expect(guest).toBeHidden();
  await expect(tools).toBeHidden();
  await expect(page.locator('[data-empty-state]')).toBeHidden();
  canvas.resolve();
  await expect(page.locator('.card-skeleton')).toHaveCount(5);
  await expect(page.locator('[data-entry-status]')).toHaveText('Завантажуємо картки…');
  await expect(page.locator('.entry-pulse')).toBeVisible();
  await expect(page.locator('[data-navigation-hud]')).toBeHidden();
  await expect(page.locator('.context-navigator__launcher')).toBeHidden();
  const action = page.locator('[data-item-id="c"] .canvas-card');
  const before = await action.elementHandle();
  const thought = await page.locator('[data-item-id="d"]').elementHandle();
  const bounds = await action.boundingBox();
  await page.screenshot({ path: info.outputPath('loading.png') });
  catalog.resolve();
  await expect(action).toContainText(titles[2]);
  expect(await before.evaluate(el => el.isConnected)).toBe(true);
  expect(await thought.evaluate(el => el.dataset.lens)).toBe('hexagon');
  expect(await action.boundingBox()).toEqual(bounds);
  await expect(page.locator('.card-skeleton')).toHaveCount(0);
  await expect(page.locator('[data-entry-status]')).toBeHidden();
  await expect(tools).toBeVisible();
  await expect(page.locator('.context-navigator__launcher')).toBeVisible();
  await expect(page.locator('[data-navigation-hud]')).toBeVisible();
});

test('temporary identity error retries with the stored session and opens an empty board', async ({ page }) => {
  const calls = await withSession(page);
  await page.route('**/auth/sso/me/', route => route.fulfill({ status: 503, json: {} }), { times: 1 });
  await page.route('**/canvas/?*', route => route.fulfill({ json: { ...board, items: [], connections: [] } }));
  await page.goto('/');
  await expect(page.locator('[data-session-error]')).toBeVisible();
  await expect(page.locator('[data-guest-landing]')).toBeHidden();
  await expect(page.locator('[data-canvas]')).toBeHidden();
  await page.locator('[data-session-retry]').click();
  await expect(page.locator('[data-empty-state]')).toBeVisible();
  await expect(page.locator('[data-entry-status]')).toBeHidden();
  await expect(page.locator('[data-resource-palette-launcher]')).toBeEnabled();
  expect(calls.filter(path => path === '/auth/token/refresh/')).toHaveLength(2);
  expect(calls).not.toContain('/catalog/resolve/');
});

test('retry a layout failure; reduced motion, unavailable catalog and sign-out', async ({ page }) => {
  const catalog = Promise.withResolvers();
  await withSession(page, { catalog: catalog.promise });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.route('**/canvas/?*', route => route.fulfill({ status: 503, json: {} }), { times: 1 });
  await page.route('**/catalog/resolve/?*', async route => {
    await catalog.promise;
    await route.fulfill({ status: 502, json: {} });
  });
  await page.goto('/');
  await expect(page.locator('[data-connection-status]')).toBeVisible();
  await expect(page.locator('[data-connection-dismiss]')).toBeHidden();
  await page.locator('[data-connection-retry]').click();
  await expect(page.locator('[data-canvas] .card-skeleton')).toHaveCount(5);
  await expect(page.locator('.entry-pulse')).toBeHidden();
  await expect(page.locator('.geometry-canvas').last()).toHaveCSS('animation-name', 'none');
  catalog.resolve();
  await expect(page.locator('[data-canvas] .card-skeleton')).toHaveCount(0);
  await expect(page.locator('[data-entry-status]')).toBeHidden();
  await expect(page.locator('[data-workspace-launchers]')).toBeVisible();
  await page.locator('[data-account-button]').click();
  await page.locator('[data-sign-out]').click();
  await expect(page.locator('[data-guest-landing]')).toBeVisible();
  await expect(page.locator('[data-canvas] .canvas-card')).toHaveCount(0);
  await expect(page.locator('.context-navigator__launcher')).toBeHidden();
});

test('opening Upstream directly never fetches a canvas or shows its tools', async ({ page }) => {
  const calls = await withSession(page);
  await page.goto('/?view=upstream');
  await expect(page.locator('[data-upstream]')).toBeVisible();
  await expect(page.locator('[data-canvas]')).toBeHidden();
  await expect(page.locator('[data-entry-status]')).toBeHidden();
  await expect(page.locator('.context-navigator__launcher')).toBeHidden();
  expect(calls).not.toContain('/canvas/');
});

test('signing out during layout loading discards the response without requesting private titles', async ({ page }) => {
  const canvas = Promise.withResolvers();
  const calls = await withSession(page, { canvas: canvas.promise });
  await page.goto('/');
  await expect.poll(() => calls.includes('/canvas/')).toBe(true);
  await page.locator('[data-account-button]').click();
  await page.locator('[data-sign-out]').click();
  await expect(page.locator('[data-guest-landing]')).toBeVisible();
  const response = page.waitForResponse('**/canvas/?*');
  canvas.resolve();
  await (await response).finished();
  await expect(page.locator('[data-canvas] .canvas-card')).toHaveCount(0);
  await expect(page.locator('[data-guest-preview] .canvas-card')).toHaveCount(4);
  await expect(page.locator('[data-entry-status]')).toBeHidden();
  expect(calls).not.toContain('/catalog/resolve/');
});

test('immediately available cards never show a delayed loading message', async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 5000));
  await page.addInitScript(() => {
    window.flashes = [];
    new MutationObserver(changes => {
      for (const { target } of changes) {
        if (target.matches('[data-guest-landing], [data-entry-status]') && !target.hidden) {
          window.flashes.push(target.className);
        }
      }
    }).observe(document, { subtree: true, attributeFilter: ['hidden'] });
  });
  await withSession(page);
  await page.goto('/');
  await expect(page.locator('[data-item-id="c"]')).toContainText(titles[2]);
  await page.clock.fastForward(1000);
  await expect(page.locator('[data-entry-status]')).toBeHidden();
  await expect(page.locator('[data-canvas]')).toHaveAttribute('aria-busy', 'false');
  expect(await page.evaluate(() => window.flashes)).toEqual([]);
});

test('before main loads, the neutral grid respects a saved dark theme on a light device', async ({ page }) => {
  const script = Promise.withResolvers();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => localStorage.setItem('actions:theme:v1', 'dark'));
  await page.route('**/src/main.js*', async route => {
    await script.promise;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('#app:empty')).toHaveCSS('background-color', 'rgb(2, 3, 8)');
  script.resolve();
  await expect(page.locator('[data-guest-sign-in]')).toBeVisible();
});
