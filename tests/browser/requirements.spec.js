import { expect, test } from '@playwright/test';

const board = '/tests/browser/fixtures/dependencies.html';
const url = board + '?view=requirements';
const base = '/sources/majom/requirements/';
const calls = (page) => page.evaluate(() => window.graphFixture.calls);
const req = (page, id) => page.locator('[data-requirement-id=' + id + ']');
const title = (page) => page.locator('#dep-details h1');
const editor = (page) => page.locator('#dep-overlay');
const port = (page) => page.locator('#dep-port');
const scale = (page) => page.locator('#dep-scale');

test('open a requirement directly from its ticket, then return to the canvas', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/membrane.html?ticket&scale=1');
  const ticket = page.locator('[data-lens="ticket"]');
  await ticket.hover();
  await ticket.getByRole('button', { name: 'Open requirements map' }).click();
  await expect(page).toHaveURL(/view=requirements&requirement=2/);
  await expect(title(page)).toHaveText('Результат видно в перші 3 секунди');
  await page.locator('#dep-back').click();
  await expect(ticket).toBeVisible();
});

test('standalone requirements and cross-achievement dependencies need only the graph', async ({ page }) => {
  await page.goto(url + '&requirement=save');
  await expect(title(page)).toHaveText('Заявка є в CRM');
  await expect(page.locator('#dep-nodes button')).toHaveCount(7);
  await expect(req(page, 'save').locator('small')).toHaveText('1 прогалина');
  await expect(req(page, 'export')).toBeInViewport();
  await expect(page.locator('[data-action-id]')).toHaveCount(0);
  await expect(page.locator('#dep-details')).toContainText('Не налаштовано інтеграцію');
  await expect(page.locator('#dep-details')).toContainText('Форма приймає заявки');
  await expect(page.locator('#dep-details')).toContainText('Менеджер отримує сповіщення');
  expect((await calls(page)).map(([path]) => path)).toEqual([base + 'graph/']);
  await expect(page.locator('#dep-query')).toHaveAttribute('placeholder', 'Знайти вимогу');
});

test('drag from prerequisite, confirm and undo without changing the camera', async ({ page }) => {
  await page.goto(url + '&requirement=save');
  await expect(port(page)).toBeVisible();
  const before = await scale(page).innerText();
  await page.locator('#dep-plus').click();
  await expect(scale(page)).not.toHaveText(before);
  const zoom = await scale(page).innerText();
  await port(page).dragTo(req(page, 'export'));
  await expect(editor(page).locator('[data-kind]')).toHaveCount(1);
  await editor(page).getByText('Додати залежність').click();
  await expect(page.locator('#dep-details')).toContainText('Експорт даних');
  expect((await calls(page))[1]).toEqual([
    base + 'dependencies/', 'POST', { source_id: 'save', target_id: 'export' },
  ]);
  await expect(scale(page)).toHaveText(zoom);
  await page.locator('#dep-undo').click();
  await expect(page.locator('#dep-details')).not.toContainText('Експорт даних');
  expect((await calls(page))[3][1]).toBe('DELETE');
  await expect(req(page, 'export')).toBeVisible();
  await expect(scale(page)).toHaveText(zoom);
});

test('achievement cannot be linked; search, cycle guard and disconnect work', async ({ page }) => {
  await page.goto(url + '&achievement=crm');
  await expect(port(page)).toBeHidden();
  await expect(title(page)).toHaveText('Обробка заявок');
  await page.locator('#dep-query').fill('Менеджер');
  await page.locator('#dep-query').press('Enter');
  await expect(page).toHaveURL(/requirement=notify/);
  await port(page).click();
  await expect(editor(page).locator('.dep-options button')).toHaveCount(4);
  await editor(page).locator('input').fill('форма');
  await editor(page).locator('input').press('Enter');
  await expect(editor(page)).toContainText('цикл залежностей');
  await expect(editor(page).locator('[data-kind]')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');
  await page.locator('#dep-toggle-details').click();
  await page.locator('.requirement-edge button:last-child').click();
  await editor(page).getByText('Від’єднати').click();
  await expect(page.locator('#dep-details')).toContainText('Немає передумов');
  expect((await calls(page))[1].slice(0, 2)).toEqual([base + 'dependencies/second/', 'DELETE']);
});

test('mobile: ticket selection opens its resource, then search and history restore selection', async ({ page }) => {
  await page.goto(board);
  const ticket = page.locator('[data-item-id="ticket"]');
  await ticket.locator('.canvas-card').click();
  await expect(ticket).toHaveClass(/is-canvas-selected/);
  await page.locator('[data-requirements-launcher]').click();
  await expect(page).toHaveURL(/view=requirements&requirement=save/);
  await expect(title(page)).toHaveText('Заявка є в CRM');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#dep-fit').click();
  await page.locator('#dep-query').fill('експорт');
  await page.locator('#dep-query').press('Enter');
  await expect(title(page)).toHaveText('Експорт даних');
  await page.goBack();
  await expect(req(page, 'save')).toHaveAttribute('aria-pressed', 'true');
  await expect(req(page, 'save')).toBeInViewport();
});

test('saved write followed by failed refresh retries GET only', async ({ page }) => {
  await page.goto(url + '&requirement=save');
  await port(page).click();
  await editor(page).locator('input').fill('експорт');
  await editor(page).locator('input').press('Enter');
  await page.evaluate(() => { window.graphFixture.failRead = true; });
  await editor(page).locator('[data-kind]').click();
  await expect(page.locator('#dep-empty')).toContainText('Зміни збережено');
  await page.evaluate(() => { window.graphFixture.failRead = false; });
  await page.locator('#dep-retry').click();
  await expect(page.locator('#dep-details')).toContainText('Експорт даних');
  expect((await calls(page)).map(([, method]) => method)).toEqual(['GET', 'POST', 'GET', 'GET']);
});

test('empty map and stale link offer a way back to the board', async ({ page }) => {
  await page.goto(board);
  await page.evaluate(() => {
    window.graphFixture.requirements = { achievements: [], requirements: [], gaps: [], dependencies: [] };
  });
  await page.locator('[data-requirements-launcher]').click();
  await expect(page.locator('#dep-empty')).toContainText('Поки немає вимог');
  await page.locator('#dep-back').click();
  await expect(page.locator('[data-canvas]')).toBeVisible();
  await page.goto(url + '&requirement=stale');
  await expect(page).toHaveURL(/view=requirements$/);
  await expect(req(page, 'save')).toHaveAttribute('aria-pressed', 'true');
});
