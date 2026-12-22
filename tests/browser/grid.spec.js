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
    const detail = page.locator('[data-grid-detail]');
    await expect(detail).toHaveAttribute('data-active', '');
    await page.keyboard.down(key);
    await expect.poll(async () => (await pos()).x).toBeCloseTo(start.x + 37 / scale, 1);
    await expect(detail).not.toHaveAttribute('data-active', '');
    await page.keyboard.up(key);
    await expect.poll(pos).toEqual(snapped);
    expect(await writes(page)).toEqual([]);
    const preview = await card(page).boundingBox();
    await page.mouse.up();
    await expect(detail).not.toHaveAttribute('data-active', '');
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
  await expect(page.locator('[data-grid-detail]')).not.toHaveAttribute('data-active', '');
  await expect.poll(() => card(page).boundingBox()).toEqual(start);
  expect(await writes(page)).toEqual([]);
});

test('compact grip stays on the frame until release; local dots follow the card', async ({ page }) => {
  await open(page, .2, 'action');
  const item = card(page);
  const detail = page.locator('[data-grid-detail]');
  await item.locator('article').click();
  await expect(item).toHaveAttribute('data-controls', 'compact');
  await startDrag(page, item.locator('[data-resize-handle]'), 26, 22);
  await expect(detail).toHaveAttribute('data-active', '');
  await expect.poll(async () => (await item.boundingBox()).height).toBeGreaterThan(60);
  await expect(item).toHaveAttribute('data-controls', 'compact');
  const rect = await item.boundingBox();
  const projection = await detail.evaluate(el => {
    const style = getComputedStyle(el);
    return {
      x: parseFloat(style.getPropertyValue('--focus-x')),
      y: parseFloat(style.getPropertyValue('--focus-y')),
      step: parseFloat(style.backgroundSize),
      mask: style.maskImage,
    };
  });
  expect(projection.step).toBeCloseTo(3);
  expect(projection.x).toBeCloseTo(rect.x + rect.width / 2, 1);
  expect(projection.y).toBeCloseTo(rect.y + rect.height / 2, 1);
  expect(projection.mask).toContain('radial-gradient');
  await page.mouse.up();
  await expect(item).toHaveAttribute('data-controls', 'regular');
  await expect(detail).not.toHaveAttribute('data-active', '');
  expect(await item.boundingBox()).toEqual(rect);
});

test('releasing with a modifier keeps legacy anchor and original auto size', async ({ page }) => {
  await open(page, .47, 'task');
  const start = await card(page).boundingBox();
  await startDrag(page, card(page), 47, 0);
  await expect(card(page)).toHaveAttribute('data-grid-size', '');
  await page.keyboard.down('Meta');
  await expect(card(page)).not.toHaveAttribute('data-grid-size', '');
  await page.mouse.up();
  await page.keyboard.up('Meta');
  expect((await writes(page))[0].changes).toEqual([{ itemId: 'item-0', x: 200, y: 110 }]);
  const result = await card(page).boundingBox();
  expect(result.width).toBeCloseTo(start.width, 1);
  expect(result.height).toBeCloseTo(start.height, 1);
  await page.reload();
  await expect.poll(() => card(page).boundingBox()).toEqual(result);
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

for (const kind of ['hypothesis', 'task', 'requirement']) {
  test(kind + ' symmetric resize, modifier, keyboard and reset', async ({ page }) => {
    await open(page, .6, kind);
    const grip = card(page).locator('[data-resize-handle]');
    const box = () => card(page).boundingBox();
    const start = await box();
    // Legacy Auto rects use the browser's integer layout measurements.
    const original = await card(page).locator('.canvas-card').evaluate(el => ({
      x: 100 + el.offsetWidth / 2, y: 110 + el.offsetHeight / 2,
    }));
    const pos = { x: Math.round(original.x / 15) * 15, y: Math.round(original.y / 15) * 15 };
    await card(page).locator('.canvas-card').click();
    await startDrag(page, grip, 52, 33);
    await expect(page.locator('[data-grid-detail]')).toHaveAttribute('data-active', '');
    const width = Math.round((start.width + 104) / 18) * 30;
    await expect.poll(async () => (await box()).width).toBeCloseTo(width * .6, 1);
    expect(center(await box(), .6)).toEqual(pos);
    await page.keyboard.down('Control');
    await expect.poll(async () => (await box()).width).toBeCloseTo(start.width + 104, 0);
    await expect(page.locator('[data-grid-detail]')).not.toHaveAttribute('data-active', '');
    expect(center(await box(), .6)).toEqual(original);
    await page.keyboard.up('Control');
    await expect.poll(async () => center(await box(), .6)).toEqual(pos);
    await page.mouse.up();
    await expect(page.locator('[data-grid-detail]')).not.toHaveAttribute('data-active', '');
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

for (const [kind, scale] of [
  ['action', .2], ['question', .21], ['motive', .25], ['hypothesis', .3],
  ['decision', .47], ['excerpt', .75], ['task', 1], ['requirement', .2],
]) {
  test('minimum ' + kind + ' remains draggable and resizable at ' + scale, async ({ page }) => {
    await open(page, scale, kind);
    const item = card(page);
    const grip = item.locator('[data-resize-handle]');
    const box = () => item.boundingBox();
    const start = await box();
    await item.locator('article').click();
    await startDrag(page, grip, -Math.ceil(start.width / 2), -Math.ceil(start.height / 2));
    await page.mouse.up();
    await expect(item).toHaveAttribute('data-manual-size', '');
    await expect.poll(() => writes(page)).toHaveLength(1);
    const small = await box();
    const before = center(small, scale);
    await page.keyboard.press('Escape');
    await expect(grip).toBeHidden();
    await item.hover();
    if (Math.min(small.width, small.height) < 60) {
      await expect(item.locator('[data-connection-handle="top"]')).toHaveCSS('pointer-events', 'none');
    }

    await startDrag(page, item, 37, 23);
    const expected = {
      x: Math.round((before.x + 37 / scale) / 15) * 15,
      y: Math.round((before.y + 23 / scale) / 15) * 15,
    };
    await expect.poll(async () => center(await box(), scale)).toEqual(expected);
    await page.mouse.up();
    await expect(page.locator('[data-link-session]')).toBeHidden();
    await expect.poll(() => writes(page)).toHaveLength(2);
    expect((await writes(page))[1].changes[0]).toEqual({
      itemId: 'item-0', ...expected, positionAnchor: 'center',
    });
    const blocked = await item.evaluate(el => {
      const buttons = Array.from(el.querySelectorAll('.card-controls button'));
      return [...buttons, el.querySelector('article')].filter(target => {
        const r = target.getBoundingClientRect();
        return !target.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }).map(target => target.className);
    });
    expect(blocked).toEqual([]);
    await startDrag(page, grip, 19, 13);
    const size = async () => {
      const b = await box();
      return [Math.round(b.width / scale), Math.round(b.height / scale)];
    };
    await expect.poll(size).toEqual([
      Math.round((small.width + 38) / scale / 30) * 30,
      Math.round((small.height + 26) / scale / 30) * 30,
    ]);
    const preview = await box();
    await page.mouse.up();
    await expect.poll(() => writes(page)).toHaveLength(3);
    await page.reload();
    await expect.poll(box).toEqual(preview);
  });
}
