import { expect, test } from '@playwright/test';
import { fixture, calls, title, editor, port, node, kind, pick, drag } from './graph-helpers.js';

const url = fixture + '?view=action&root=';

test('focused map uses only graph data; camera and selection survive history', async ({ page }) => {
  await page.goto(url + 'launch');
  await expect(title(page)).toHaveText('Опублікувати сайт');
  await expect(page.locator('#dep-details')).toContainText('потрібні обидві умови');
  await expect(page.locator('#dep-nodes .membrane-node[data-material=coral]')).toHaveCount(5);
  await expect(page.locator('#dep-nodes [data-card-open], #dep-nodes [data-item-id], #dep-nodes button')).toHaveCount(0);
  await expect(page.locator('#dep-query, #dep-zoom, #dep-overview, #dep-legend, [data-structured-view-nav]')).toHaveCount(0);
  await expect(page.locator('[data-canvas]')).toBeHidden();
  await expect(page.locator('[data-workspace-switch]')).toBeHidden();
  const camera = () => page.locator('#dep-nodes').evaluate(el => el.style.transform);
  const initial = await camera();
  await page.mouse.move(150, 100);
  await page.mouse.wheel(0, 35);
  await expect.poll(camera).not.toEqual(initial);
  const moved = await camera();
  await node(page, 'brief').click();
  await expect(page).toHaveURL(/action=brief/);
  await page.goBack();
  await expect(title(page)).toHaveText('Опублікувати сайт');
  await expect.poll(camera).toEqual(moved);
  await page.goForward();
  await expect(title(page)).toHaveText('Підготувати бриф');
  await expect.poll(async () => (await calls(page)).map(([path]) => path)).toEqual(['/actions/graph/']);
});

test('drag onto an action, reverse and undo without deleting any action', async ({ page }) => {
  await page.goto(url + 'site');
  await port(page).dragTo(node(page, 'content'));
  await expect(editor(page)).toBeVisible();
  expect(await calls(page)).toHaveLength(1);
  await editor(page).locator('.reverse').click();
  await kind(page, 'blocking').click();
  await expect(page.locator('#dep-details .status')).toHaveText('Заблоковано');
  expect((await calls(page))[1]).toEqual([
    '/actions/relations/',
    'POST',
    { source_id: 'content', target_id: 'site', kind: 'blocking' },
  ]);
  await page.locator('#dep-undo').click();
  await expect(page.locator('#dep-notice')).toBeHidden();
  expect((await calls(page))[3][1]).toBe('DELETE');
  expect(await page.evaluate(() => window.graphFixture.graph.actions.length)).toBe(13);
});

test('drag to empty space, cancel with Escape, then create a linked action once', async ({ page }) => {
  await page.goto(url + 'site');
  await expect(port(page)).toBeVisible();
  await drag(page, { x: 90, y: 115 });
  await expect(editor(page).locator('input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(editor(page)).toBeHidden();
  await pick(page, 'Новий крок');
  expect(await calls(page)).toHaveLength(1);
  await kind(page, 'decomposition').click();
  await expect(page.getByRole('button', { name: 'Новий крок', exact: true })).toBeVisible();
  expect((await calls(page))[1]).toEqual([
    '/actions/relations/with-action/',
    'POST',
    {
      existing_action_id: 'site',
      title: 'Новий крок',
      direction: 'outgoing',
      kind: 'decomposition',
      request_id: expect.any(String),
    },
  ]);
  await page.keyboard.press('Control+z');
  await expect(page.locator('#dep-unlinked b')).toHaveText('2');
  await page.locator('#dep-toggle-details').click();
  await page.locator('#dep-unlinked').click();
  await editor(page).getByText('Новий крок').click();
  await expect(title(page)).toHaveText('Новий крок');
});

test('click the visible edge to edit it in place, restore its type and detach', async ({ page }) => {
  await page.goto(url + 'site');
  await expect(port(page)).toBeVisible();
  const center = async (id) => {
    const box = await node(page, id).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const a = await center('design'),
    b = await center('launch');
  // Click a painted pixel of the outward arc, not a straight chord between cards.
  const right = await node(page, 'launch').evaluate(el => el.getBoundingClientRect().right);
  const y = (a.y + b.y) / 2;
  const x = await page.locator('#dep-surface canvas').first().evaluate((canvas, { right, y }) => {
    const row = canvas.getContext('2d').getImageData(0, Math.round(y), canvas.width, 1).data;
    for (let x = Math.ceil(right); x < canvas.width; x++) if (row[x * 4 + 3] > 80) return x;
  }, { right, y });
  expect(x).toBeGreaterThan(right);
  await page.mouse.click(x, y);
  await expect(editor(page).locator('.detach')).toBeVisible();
  await kind(page, 'blocking').click();
  await expect(page.locator('#dep-notice')).toBeVisible();
  expect((await calls(page))[1]).toEqual([
    '/actions/relations/10/',
    'PATCH',
    { source_id: 'design', target_id: 'launch', kind: 'blocking' },
  ]);
  await page.locator('#dep-undo').click();
  await expect(page.locator('#dep-notice')).toBeHidden();
  expect((await calls(page))[3]).toEqual([
    '/actions/relations/10/',
    'PATCH',
    { source_id: 'design', target_id: 'launch', kind: 'sequence' },
  ]);
  await node(page, 'content').click();
  await page.locator('#dep-toggle-details').click();
  await page.locator('#dep-details').getByText('Підготувати контент містить Написати текст').click();
  await editor(page).locator('.detach').click();
  await expect(page.locator('#dep-notice')).toBeVisible();
  expect((await calls(page))[5][1]).toBe('DELETE');
  await page.locator('#dep-undo').click();
  await expect(page.locator('#dep-notice')).toBeHidden();
  expect((await calls(page))[7][2]).toMatchObject({ kind: 'decomposition', position: 3, target_id: 'copy' });
});

test('returning to a desktop map from a smaller screen fits the selection and labels', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.goto(url + 'launch');
  await expect(title(page)).toHaveText('Опублікувати сайт');
  await expect(node(page, 'launch')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => history.state?.action?.camera.width))
    .toBeGreaterThan(900);
  await page.locator('#dep-back').click();
  await page.setViewportSize({ width: 391, height: 844 });
  await page.goBack();
  await expect(page.locator('#dep-nodes [aria-pressed=true]')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#dep-nodes [aria-pressed=true] span')).toHaveText('Опублікувати сайт');
  await expect(port(page)).toBeInViewport();
  await expect(page.locator('#dep-nodes .membrane-title').first()).toHaveCSS('font-size', '30px');
});

test('completion refreshes availability, undo completion and reject a stale revision', async ({ page }) => {
  await page.goto(url + 'design');
  await page.locator('#dep-toggle-details').click();
  const details = page.locator('#dep-details');
  await details.getByText('Завершити дію', { exact: true }).click();
  await expect(node(page, 'design')).toHaveAttribute('data-state', 'done');
  await expect(node(page, 'launch')).toHaveAttribute('data-state', 'locked');
  await details.getByText('Відновити дію').click();
  await expect(node(page, 'design')).toHaveAttribute('data-state', 'ready');
  await page.evaluate(() => { window.graphFixture.conflict = true; });
  await details.getByText('Завершити дію', { exact: true }).click();
  await expect(page.locator('#dep-notice')).toContainText('вже змінено');
  await expect(node(page, 'design')).toHaveAttribute('data-state', 'ready');
  expect((await calls(page)).filter(([key]) => key === 'completion')).toEqual([
    ['completion', 'design', true, 1], ['completion', 'design', false, 2], ['completion', 'design', true, 3],
  ]);
});

test('detaching a selected child returns focus to the root and undo restores the branch', async ({ page }) => {
  await page.goto(url + 'content');
  await expect(node(page, 'site')).toHaveCount(0);
  await node(page, 'copy').click();
  await page.locator('#dep-toggle-details').click();
  await page.locator('#dep-details').getByText('Підготувати контент містить Написати текст').click();
  await editor(page).locator('.detach').click();
  await expect(page.locator('#dep-trail')).toHaveCount(0);
  await expect(node(page, 'copy')).toHaveCount(0);
  await expect(node(page, 'content')).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/view=action&root=content$/);
  await page.locator('#dep-undo').click();
  await expect(node(page, 'copy')).toBeInViewport();
});

test('add a component from Details without placing it on the canvas', async ({ page }) => {
  await page.goto(url + 'site');
  await page.locator('#dep-toggle-details').click();
  await page.locator('#dep-details').getByText('Додати складову').click();
  await editor(page).locator('input').fill('Нова сторінка');
  await editor(page).locator('input').press('Enter');
  await expect(kind(page, 'decomposition')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#dep-nodes').getByText('Нова сторінка')).toBeVisible();
  expect((await calls(page)).map(([key]) => key)).toEqual([
    '/actions/graph/', '/actions/relations/with-action/', '/actions/graph/',
  ]);
});

for (const theme of ['dark', 'light']) {
  test('nested branch and relation preview in ' + theme, async ({ page }, info) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/tests/browser/fixtures/dependencies.html' + (theme === 'light' ? '?fallback' : ''));
    await expect(page.locator('[data-item-id=card]')).toBeVisible();
    await page.evaluate(theme => {
      document.documentElement.dataset.theme = theme;
      const names = ['Привести себе в пиздату форму', 'Кунг-фу', 'Бокс', 'Розтяжка', 'Прес', 'Тренування за сертифікатом'];
      window.graphFixture.graph = {
        actions: names.map((title, i) => ({ id: i ? 'a' + i : 'site', title, revision: 1 })),
        relations: ['site', 'site', 'site', 'site', 'a2'].map((source_id, i) => ({
          id: String(i), source_id, target_id: 'a' + (i + 1), kind: 'decomposition', position: i,
        })),
      };
    }, theme);
    await page.locator('[data-item-id=card]').hover();
    await page.locator('[data-item-id=card] [data-card-open]').click();
    await expect(page.locator('#dep-nodes .membrane-title')).toHaveCount(6);
    await expect(node(page, 'a5')).toBeInViewport({ ratio: 1 });
    await node(page, 'a3').hover();
    await expect(port(page)).toHaveAttribute('data-source', 'a3');
    await port(page).dragTo(node(page, 'a4'));
    await expect(kind(page, 'decomposition')).toHaveAttribute('aria-disabled', 'true');
    await expect(kind(page, 'sequence')).toBeFocused();
    await page.screenshot({ path: info.outputPath('branch-' + theme + '.png') });
    await kind(page, 'sequence').click();
    await expect(editor(page)).toBeHidden();
    await expect(page.locator('#dep-details')).toContainText('Розтяжка');
    await expect(node(page, 'a4')).toHaveAttribute('data-state', 'locked');
    expect((await calls(page)).find(([, method]) => method === 'POST')[2]).toEqual({
      source_id: 'a3', target_id: 'a4', kind: 'sequence',
    });
  });
}
