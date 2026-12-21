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

test('all independent actions share an orbit and changing selection does not move them', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/dependencies.html');
  await page.evaluate(() => {
    window.graphFixture.graph.relations = [];
  });
  await page.locator('[data-dependencies-launcher]').click();
  await expect(port(page)).toBeVisible();
  const sockets = page.locator('#dep-nodes button:visible');
  await expect(sockets).toHaveCount(13);
  const centers = () =>
    sockets.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return [x + width / 2 - innerWidth / 2, y + height / 2 - innerHeight / 2];
      }),
    );
  const before = await centers();
  const radii = before.map(([x, y]) => Math.hypot(x, y));
  expect(Math.min(...radii)).toBeGreaterThan(100);
  expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(1);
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
  // Sequence arcs bend outwards from the centre of the dial.
  const { width, height } = page.viewportSize();
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  const dx = b.x - a.x, dy = b.y - a.y;
  const bend = 0.06 * Math.sign(dx * (y - height / 2) - dy * (x - width / 2));
  await page.mouse.click(x - dy * bend, y + dx * bend);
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
  await expect(page.locator('#dep-unlinked b')).toHaveText('13');
  await pick(page, 'Ідеї');
  await kind(page, 'decomposition').click();
  await expect(page.locator('#dep-unlinked b')).toHaveText('11');
  // Adding a new orbit must not push the dial off centre in whole-map mode.
  await expect(page.locator('#dep-nodes')).toHaveCSS(
    'transform',
    `matrix(1, 0, 0, 1, ${page.viewportSize().width / 2}, ${page.viewportSize().height / 2})`,
  );
  await expect(page.locator('#dep-nodes button')).toHaveCount(13);
  await pick(page, 'Реклама');
  await kind(page, 'sequence').click();
  await expect(page.locator('#dep-unlinked b')).toHaveText('10');
  await expect(page.locator('#dep-nodes button')).toHaveCount(13);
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
