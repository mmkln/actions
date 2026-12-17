import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1400, height: 900 } });
const card = page => page.locator('[data-item-id="item-0"]');
const writes = page => page.evaluate(() => window.layoutWrites);
const grid = page => page.getByRole('button', { name: 'Grid settings' });

async function open(page, scale = .47, kind = 'hypothesis') {
  await page.goto('/tests/browser/fixtures/membrane.html?resize=' + kind + '&scale=' + scale);
  await expect(card(page)).toContainText('Якщо показати');
  await expect.poll(async () => (await card(page).boundingBox()).x).toBeCloseTo(90 + 100 * scale, 1);
}

async function startDrag(page, locator, dx, dy) {
  const box = await locator.boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 3 });
}

function center(box, scale) {
  return {
    x: Math.round((box.x + box.width / 2 - 90) / scale * 100) / 100,
    y: Math.round((box.y + box.height / 2 - 120) / scale * 100) / 100,
  };
}

test('independent settings persist and never move old cards', async ({ page }) => {
  await open(page);
  const before = await card(page).boundingBox();
  const visible = page.getByLabel('Show grid');
  const snap = page.getByLabel('Snap to grid');
  await grid(page).click();
  await expect(visible).toBeChecked();
  await expect(snap).toBeChecked();
  await visible.uncheck();
  await expect(page.locator('[data-canvas-viewport]')).toHaveAttribute('data-hide-grid', '');
  await expect(snap).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(visible).toBeHidden();
  await page.reload();
  await expect(card(page)).toContainText('Якщо показати');
  await grid(page).click();
  await expect(visible).not.toBeChecked();
  await expect(snap).toBeChecked();
  await snap.uncheck();
  await visible.check();
  await page.keyboard.press('Escape');
  expect(await card(page).boundingBox()).toEqual(before);
  expect(await writes(page)).toEqual([]);
  await startDrag(page, card(page), 47, 0);
  await page.mouse.up();
  expect((await writes(page))[0].changes[0]).toEqual({ itemId: 'item-0', x: 200, y: 110 });
});

for (const [scale, key] of [[.3, 'Control'], [.47, 'Meta'], [1, 'Control']]) {
  test('center snaps at scale ' + scale + '; stationary ' + key + ' bypass and reload', async ({ page }) => {
    await open(page, scale);
    const pos = async () => center(await card(page).boundingBox(), scale);
    const start = await pos();
    const snapped = {
      x: Math.round((start.x + 37 / scale) / 15) * 15,
      y: Math.round((start.y + 23 / scale) / 15) * 15,
    };
    await startDrag(page, card(page), 37, 23);
    await expect.poll(pos).toEqual(snapped);
    await page.keyboard.down(key);
    await expect.poll(async () => (await pos()).x).toBeCloseTo(start.x + 37 / scale, 1);
    await page.keyboard.up(key);
    await expect.poll(pos).toEqual(snapped);
    expect(await writes(page)).toEqual([]);
    const preview = await card(page).boundingBox();
    await page.mouse.up();
    expect((await writes(page))[0].changes).toEqual([{ itemId: 'item-0', ...snapped, positionAnchor: 'center' }]);
    await page.reload();
    await expect(card(page)).toContainText('Якщо показати');
    await expect.poll(async () => card(page).boundingBox()).toEqual(preview);
  });
}

test('escape cancels the legacy upgrade and restores original size', async ({ page }) => {
  await open(page, .6, 'task');
  const start = await card(page).boundingBox();
  await startDrag(page, card(page), 41, 28);
  await expect(card(page)).toHaveAttribute('data-grid-size', '');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect.poll(() => card(page).boundingBox()).toEqual(start);
  expect(await writes(page)).toEqual([]);
});

test('a selection moves by one delta based on the grabbed card', async ({ page }) => {
  await open(page, .6);
  const second = page.locator('[data-item-id="item-1"]');
  const firstPos = center(await card(page).boundingBox(), .6);
  const secondPos = center(await second.boundingBox(), .6);
  await card(page).locator('.canvas-card').click();
  await second.locator('.canvas-card').click({ modifiers: ['Shift'] });
  await expect(page.locator('.is-canvas-selected')).toHaveCount(2);
  await startDrag(page, second, 21, 17);
  await page.mouse.up();
  const { changes } = (await writes(page))[0];
  expect(changes).toHaveLength(2);
  const dx = Math.round((secondPos.x + 21 / .6) / 15) * 15 - secondPos.x;
  const dy = Math.round((secondPos.y + 17 / .6) / 15) * 15 - secondPos.y;
  await expect.poll(async () => center(await card(page).boundingBox(), .6))
    .toEqual({ x: firstPos.x + dx, y: firstPos.y + dy });
  expect(changes[1].x - changes[0].x).toBe(1000);
  expect(changes[1].y - changes[0].y).toBe(60);
});

test('ordinary palette placement uses a free grid point without pushing other cards', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/membrane.html?existing');
  await page.locator('[data-resource-palette-launcher]').click();
  await page.locator('[data-resource-palette-input]').fill('From catalog');
  await page.getByRole('option', { name: 'Add From catalog to canvas' }).click();
  const created = page.locator('[data-item-id="new"]');
  await expect(created).toContainText('From catalog');
  const { placements, layouts } = await page.evaluate(() => window.creationWrites);
  const { x, y, position_anchor } = placements[0];
  expect(position_anchor).toBe('center');
  expect(x % 15).toBe(0);
  expect(y % 15).toBe(0);
  expect(layouts).toEqual([]);
  await expect.poll(async () => center(await created.boundingBox(), .47)).toEqual({ x, y });
});

for (const kind of ['hypothesis', 'task']) {
  test(kind + ' symmetric resize, modifier, keyboard and reset', async ({ page }) => {
    await open(page, .6, kind);
    const grip = card(page).locator('[data-resize-handle]');
    const box = () => card(page).boundingBox();
    const start = await box();
    // Legacy Auto rects use the browser's integer layout measurements.
    const pos = await card(page).locator('.canvas-card').evaluate(el => ({
      x: 100 + el.offsetWidth / 2, y: 110 + el.offsetHeight / 2,
    }));
    await card(page).locator('.canvas-card').click();
    await startDrag(page, grip, 52, 33);
    const width = Math.round((start.width + 104) / 18) * 30;
    await expect.poll(async () => (await box()).width).toBeCloseTo(width * .6, 1);
    expect(center(await box(), .6)).toEqual(pos);
    await page.keyboard.down('Control');
    await expect.poll(async () => (await box()).width).toBeCloseTo(start.width + 104, 0);
    await page.keyboard.up('Control');
    await page.mouse.up();
    expect((await writes(page))[0].changes[0]).toMatchObject({ ...pos, width, positionAnchor: 'center' });
    await grip.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await box()).width).toBeCloseTo((width + 30) * .6, 1);
    await page.keyboard.press('Enter');
    await expect(card(page)).not.toHaveAttribute('data-manual-size', '');
    expect(center(await box(), .6)).toEqual(pos);
    expect((await writes(page)).at(-1).changes[0]).toMatchObject({ ...pos, width: null, height: null });
  });
}
