import { expect, test } from '@playwright/test';

const url = '/tests/browser/fixtures/dependencies.html?view=dependencies';
const calls = (page) => page.evaluate(() => window.graphFixture.calls);
const title = (page) => page.locator('#dep-details h1');
const editor = (page) => page.locator('#dep-details .relations');

test('direct link uses only graph data; camera and focus survive history, search and fit', async ({
  page,
}) => {
  await page.goto(url + '&action=launch');
  await expect(title(page)).toHaveText('Опублікувати сайт');
  await expect(page.locator('#dep-details')).toContainText('потрібні обидві умови');
  await expect(page.locator('#dep-nodes button')).toHaveCount(13);
  await expect(page.locator('[data-canvas]')).toBeHidden();
  await expect(page.locator('[data-workspace-switch]')).toBeHidden();
  const scale = page.locator('#dep-scale');
  await expect(scale).not.toHaveText('100%');
  const initial = await scale.innerText();
  await page.locator('#dep-plus').click();
  await expect(scale).not.toHaveText(initial);
  const zoomed = await scale.innerText();
  await page.keyboard.press('/');
  await expect(page.locator('#dep-query')).toBeFocused();
  await page.locator('#dep-query').fill('  ІДЕЇ   для ');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Ідеї для блогу');
  await expect(page).toHaveURL(/action=free/);
  await expect(scale).toHaveText(zoomed);
  await page.locator('#dep-fit').click();
  await expect(scale).toHaveText(initial);
  await page.goBack();
  await expect(title(page)).toHaveText('Опублікувати сайт');
  await expect(scale).toHaveText(zoomed);
  await page.goForward();
  await expect(title(page)).toHaveText('Ідеї для блогу');
  await expect.poll(async () => (await calls(page)).map(([path]) => path)).toEqual(['/actions/graph/']);
});

test('direction is explicit and deletion never removes the action', async ({ page }) => {
  await page.goto(url + '&action=free');
  const panel = editor(page);
  await panel.locator('summary').click();
  await panel.locator('select').first().selectOption('reverse:blocking');
  await panel.locator('select').last().selectOption('site');
  await panel.locator('[type=submit]').click();
  await expect(page.locator('#dep-details .status')).toHaveText('Заблоковано');
  expect((await calls(page))[1]).toEqual([
    '/actions/relations/',
    'POST',
    { source_id: 'site', target_id: 'free', kind: 'blocking' },
  ]);
  await panel.getByText('Від’єднати').click();
  await panel.getByText('Видалити зв’язок').click();
  await expect(page.locator('#dep-details .status')).toHaveText('Доступно зараз');
  await expect(page.locator('#dep-nodes button')).toHaveCount(13);
  expect((await calls(page)).map(([, method]) => method)).toEqual(['GET', 'POST', 'GET', 'DELETE', 'GET']);
});

test('failed validation preserves selection; retry after committed write only reloads', async ({ page }) => {
  await page.goto(url + '&action=free');
  const panel = editor(page);
  await panel.locator('summary').click();
  await panel.locator('select').last().selectOption('ads');
  await page.evaluate(() => {
    window.graphFixture.rejectWrite = 'dependency_cycle';
  });
  await panel.locator('[type=submit]').click();
  await expect(panel.getByRole('alert')).toContainText('цикл');
  await expect(panel.locator('select').last()).toHaveValue('ads');
  await page.evaluate(() => {
    window.graphFixture.rejectWrite = null;
    window.graphFixture.failRead = true;
  });
  await panel.locator('[type=submit]').click();
  await expect(page.locator('#dep-empty')).toContainText('Зміни збережено');
  await page.evaluate(() => {
    window.graphFixture.failRead = false;
  });
  await page.locator('#dep-retry').click();
  await expect(title(page)).toHaveText('Ідеї для блогу');
  expect((await calls(page)).map(([, method]) => method)).toEqual(['GET', 'POST', 'POST', 'GET', 'GET']);
});

test('small screens: map stays usable, missing action falls back, Canvas is a separate workspace', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + '&action=removed');
  await expect(page).toHaveURL(/view=dependencies$/);
  await expect(title(page)).toBeVisible();
  await page.locator('#dep-toggle-details').click();
  await expect(title(page)).toBeHidden();
  await page.locator('#dep-toggle-details').click();
  await page.locator('#dep-back').click();
  await expect(page.locator('[data-canvas]')).toBeVisible();
  await page.locator('[data-dependencies-launcher]').click();
  await expect(title(page)).toBeVisible();
  expect((await calls(page)).map(([path]) => path)).toEqual([
    '/actions/graph/',
    'canvas',
    'resolve',
    '/actions/graph/',
  ]);
});

test('structured entry uses resource ID, not placement ID, and Back restores the old view', async ({
  page,
}) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  await page.locator('.canvas-card').first().hover();
  await page.locator('[data-card-open]').click({ timeout: 3000 });
  await page.locator('[data-open-sequence]').click();
  await page.locator('[data-open-dependencies]').click();
  await expect(page).toHaveURL(/view=dependencies&action=site$/);
  await expect(title(page)).toHaveText('Запустити сайт');
  await expect(page.locator('[data-decomposition-back]')).toBeHidden();
  await page.goBack();
  await expect(page.locator('[data-structured-view-title]')).toHaveText('Sequence');
  await expect(page.locator('[data-dependencies]')).toBeHidden();
});

test('no prior relations required: create a child then connect siblings in sequence', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  await page.evaluate(() => {
    window.graphFixture.graph.relations = [];
  });
  await page.locator('[data-dependencies-launcher]').click();
  await expect(page.locator('#dep-nodes button')).toHaveCount(13);
  const panel = editor(page);
  await panel.locator('summary').click();
  await panel.locator('select').last().selectOption('free');
  await panel.locator('[type=submit]').click();
  await expect(panel.locator('li')).toHaveCount(1);
  await panel.locator('select').first().selectOption('sequence');
  await panel.locator('select').last().selectOption('ads');
  await panel.locator('[type=submit]').click();
  await expect(panel.locator('li')).toHaveCount(2);
  const writes = (await calls(page)).filter(([, method]) => method === 'POST').map(([, , body]) => body);
  expect(writes).toEqual([
    { kind: 'decomposition', source_id: 'site', target_id: 'free' },
    { kind: 'sequence', source_id: 'site', target_id: 'ads' },
  ]);
});

test('returning to a desktop map from a smaller screen fits the selection and labels', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.goto(url + '&action=launch');
  await expect(title(page)).toHaveText('Опублікувати сайт');
  await page.locator('#dep-plus').click();
  await expect
    .poll(() => page.evaluate(() => history.state?.dependencies?.camera.width))
    .toBeGreaterThan(900);
  await page.locator('#dep-back').click();
  await page.setViewportSize({ width: 391, height: 844 });
  await page.goBack();
  await expect(page.locator('#dep-nodes [aria-pressed=true]')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#dep-nodes [aria-pressed=true] span')).toHaveText('Опублікувати сайт');
  const clipped = await page.locator('#dep-nodes span:visible').evaluateAll((labels) =>
    labels
      .filter((label) => {
        const bounds = label.getBoundingClientRect();
        return bounds.left < 0 || bounds.right > innerWidth;
      })
      .map((label) => label.textContent),
  );
  expect(clipped).toEqual([]);
});

test('empty graph does not strand users or leave a stale inspector', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  await page.evaluate(() => {
    window.graphFixture.graph = { actions: [], relations: [] };
  });
  await page.locator('[data-dependencies-launcher]').click();
  await expect(page.locator('#dep-empty')).toContainText('Поки немає дій');
  await expect(page.locator('#dep-details')).toBeHidden();
  await page.locator('#dep-back').click();
  await expect(page.locator('[data-canvas]')).toBeVisible();
});
