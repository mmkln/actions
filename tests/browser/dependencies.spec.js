import { expect, test } from '@playwright/test';

const url = '/tests/browser/fixtures/dependencies.html?view=dependencies';
const calls = (page) => page.evaluate(() => window.graphFixture.calls);
const title = (page) => page.locator('#dep-details h1');
const editor = (page) => page.locator('#dep-overlay');
const port = (page) => page.locator('#dep-port');
const node = (page, id) => page.locator('[data-action-id=' + id + ']');
const kind = (page, type) => editor(page).locator('[data-kind=' + type + ']');
async function pick(page, query) {
  await port(page).click();
  const field = editor(page).locator('input');
  await expect(field).toBeFocused();
  await field.fill(query);
  await field.press('Enter');
}
async function drag(page, to) {
  const box = await port(page).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

test('focused map uses only graph data; camera and selection survive history', async ({ page }) => {
  await page.goto(url + '&action=launch');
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

test('all independent actions are packed without overlap and changing selection does not move them', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  await page.evaluate(() => {
    window.graphFixture.graph.relations = [];
  });
  await page.locator('[data-dependencies-launcher]').click();
  await expect(port(page)).toBeVisible();
  const sockets = page.locator('#dep-nodes [data-node-id]:visible');
  await expect(sockets).toHaveCount(13);
  const centers = () =>
    sockets.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return [x + width / 2 - innerWidth / 2, y + height / 2 - innerHeight / 2];
      }),
    );
  const before = await centers();
  expect(new Set(before.map(String)).size).toBe(13);
  await node(page, 'free').click();
  await expect(port(page)).toHaveAttribute('data-source', 'free');
  expect(await centers()).toEqual(before);
  await expect(page.locator('#dep-unlinked')).toBeHidden();
  await node(page, 'design').hover();
  await expect(port(page)).toHaveAttribute('data-source', 'design');
  await port(page).click();
  await expect(editor(page).locator('input')).toBeFocused();
});

test('drag onto an action, reverse and undo without deleting any action', async ({ page }) => {
  await page.goto(url + '&action=site');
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
  await page.goto(url + '&action=site');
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
  await page.goto(url + '&action=site');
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

test('failed validation preserves selection; retry after committed write only reloads', async ({ page }) => {
  await page.goto(url + '&action=free');
  const panel = editor(page);
  await pick(page, 'Реклама');
  await page.evaluate(() => {
    window.graphFixture.rejectWrite = 'dependency_cycle';
  });
  await kind(page, 'blocking').click();
  await expect(panel.getByRole('alert')).toContainText('цикл');
  await expect(panel.locator('.dep-pair')).toContainText('Реклама');
  await page.evaluate(() => {
    window.graphFixture.rejectWrite = null;
    window.graphFixture.failRead = true;
  });
  await kind(page, 'blocking').click();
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
  await expect(title(page)).toBeHidden();
  await page.locator('#dep-toggle-details').click();
  await expect(title(page)).toBeVisible();
  await page.locator('#dep-toggle-details').click();
  await page.locator('#dep-back').click();
  await expect(page.locator('[data-canvas]')).toBeVisible();
  await page.locator('[data-dependencies-launcher]').click();
  await expect(port(page)).toBeVisible();
  expect((await calls(page)).map(([path]) => path)).toEqual([
    '/actions/graph/',
    'canvas',
    'resolve',
    '/actions/graph/',
  ]);
});

test('action opens its resource, not the placement ID; Back returns to the canvas', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  const card = page.locator('[data-item-id=card]');
  await card.hover();
  await card.locator('[data-card-open]').click();
  await expect(page).toHaveURL(/view=dependencies&action=site$/);
  await expect(title(page)).toHaveText('Запустити сайт');
  await expect(node(page, 'site')).toBeInViewport();
  await page.goBack();
  await expect(card).toBeVisible();
  await expect(page.locator('[data-dependencies]')).toBeHidden();
});

for (const mode of ['decomposition', 'sequence']) {
  test(mode + ' legacy placement resolves to a graph URL without a history loop', async ({ page }) => {
    await page.goto('/tests/browser/fixtures/dependencies.html?view=' + mode + '&item=card');
    await expect(page).toHaveURL(/view=dependencies&action=site$/);
    await expect(node(page, 'site')).toHaveAttribute('aria-pressed', 'true');
    expect((await calls(page)).map(([path]) => path)).toEqual(['canvas', '/actions/graph/']);
  });
}

test('no prior relations required: create a child then connect siblings in sequence', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  await page.evaluate(() => {
    window.graphFixture.graph.relations = [];
  });
  await page.locator('[data-dependencies-launcher]').click();
  await expect(page.locator('#dep-nodes [data-node-id]')).toHaveCount(13);
  await expect(page.locator('#dep-unlinked b')).toHaveText('13');
  await pick(page, 'Ідеї');
  await kind(page, 'decomposition').click();
  await expect(page.locator('#dep-unlinked b')).toHaveText('11');
  await expect(node(page, 'site')).toBeInViewport();
  await expect(node(page, 'free')).toBeInViewport();
  const source = await node(page, 'site').boundingBox();
  const child = await node(page, 'free').boundingBox();
  expect(child.x).toBeGreaterThan(source.x + source.width);
  await expect(page.locator('#dep-nodes [data-node-id]')).toHaveCount(13);
  await pick(page, 'Реклама');
  await kind(page, 'sequence').click();
  await expect(page.locator('#dep-unlinked b')).toHaveText('10');
  await expect(page.locator('#dep-nodes [data-node-id]')).toHaveCount(13);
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
  await expect(node(page, 'launch')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => history.state?.dependencies?.camera.width))
    .toBeGreaterThan(900);
  await page.locator('#dep-back').click();
  await page.setViewportSize({ width: 391, height: 844 });
  await page.goBack();
  await expect(page.locator('#dep-nodes [aria-pressed=true]')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#dep-nodes [aria-pressed=true] span')).toHaveText('Опублікувати сайт');
  await expect(port(page)).toBeInViewport();
  await expect(page.locator('#dep-nodes .membrane-title').first()).toHaveCSS('font-size', '30px');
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

test('tap on mobile: new sequence remains visible and the keyboard can dismiss the picker', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tests/browser/fixtures/dependencies.html');
  await page.evaluate(() => {
    window.graphFixture.graph.relations = [];
  });
  await page.locator('[data-dependencies-launcher]').click();
  await port(page).click();
  await expect(editor(page).locator('input')).toBeFocused();
  await page.keyboard.press('Escape');
  await pick(page, 'Реклама');
  await kind(page, 'sequence').click();
  for (const id of ['site', 'ads']) await expect(node(page, id)).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#dep-details')).toBeHidden();
});

test('cancel dragging without committing or panning; clicking the plus still works', async ({ page }) => {
  await page.goto(url + '&action=site');
  await expect(port(page)).toBeVisible();
  const box = await port(page).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(900, 480, { steps: 10 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(editor(page)).toBeHidden();
  expect(await calls(page)).toHaveLength(1);
  expect(await port(page).boundingBox()).toEqual(box);
  await pick(page, 'Реклама');
  await expect(kind(page, 'sequence')).toBeVisible();
});

test('completion refreshes availability, undo completion and reject a stale revision', async ({ page }) => {
  await page.goto(url + '&action=design');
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

test('detaching a selected child keeps it reachable and undo restores its parent', async ({ page }) => {
  await page.goto(url + '&action=content');
  await expect(node(page, 'site')).toHaveCount(0);
  await node(page, 'copy').click();
  await page.locator('#dep-toggle-details').click();
  await page.locator('#dep-details').getByText('Підготувати контент містить Написати текст').click();
  await editor(page).locator('.detach').click();
  await expect(page.locator('#dep-trail')).toHaveCount(0);
  await expect(node(page, 'copy')).toHaveAttribute('aria-pressed', 'true');
  await expect(node(page, 'copy')).toBeInViewport();
  await expect(port(page)).toHaveAttribute('data-source', 'copy');
  await page.locator('#dep-undo').click();
  await expect(page.locator('#dep-trail')).toContainText('Підготувати контент');
  await expect(node(page, 'copy')).toBeInViewport();
});

test('add a component from Details without placing it on the canvas', async ({ page }) => {
  await page.goto(url + '&action=site');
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
