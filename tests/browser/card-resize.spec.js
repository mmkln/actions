import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 980 } });
const card = page => page.locator('[data-item-id="item-0"]');
const grip = page => card(page).locator('[data-resize-handle]');
const writes = page => page.evaluate(() => window.layoutWrites);

async function open(page, kind, scale) {
  await page.goto('/tests/browser/fixtures/membrane.html?free&resize=' + kind + '&scale=' + scale);
  await expect(card(page)).toContainText('Якщо показати');
  await expect(grip(page)).toBeHidden();
  await card(page).locator('.canvas-card').click();
  await expect(grip(page)).toBeVisible();
}

async function drag(page, dx, dy) {
  const box = await grip(page).boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
}

for (const [kind, scale] of [
  ['hypothesis', 1], ['action', .3], ['motive', 1], ['decision', .5],
  ['excerpt', .75], ['task', 1], ['question', .8],
  ['requirement', .2], ['requirement', .3], ['requirement', .5], ['requirement', 1],
]) {
  test('resize ' + kind + ' at ' + scale, async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await open(page, kind, scale);
    const start = await card(page).boundingBox();
    const title = card(page).locator('.membrane-title, .task-card__title');
    const font = await title.evaluate(el => getComputedStyle(el).fontSize);
    const dx = Math.round(scale * 200), dy = Math.round(scale * 80);
    await drag(page, dx, dy);
    await expect(card(page)).toHaveClass(/is-resizing/);
    await expect(card(page).locator('.connection-handle:visible')).toHaveCount(0);
    await expect.poll(async () => (await card(page).boundingBox()).width).toBeCloseTo(start.width + dx, 0);
    const changed = await card(page).boundingBox();
    expect(changed.height).toBeCloseTo(start.height + dy, 0);
    expect(changed.x).toBe(start.x);
    expect(changed.y).toBe(start.y);
    expect(await writes(page)).toEqual([]);
    await expect(title).toHaveCSS('font-size', font);
    if (kind === 'hypothesis') await page.screenshot({ path: testInfo.outputPath('preview.png') });
    await page.mouse.up();
    await expect(card(page)).not.toHaveClass(/is-resizing/);
    expect(await writes(page)).toEqual([{ baseRevision: 1, changes: [{
      itemId: 'item-0', x: 100, y: 110,
      width: Math.round(changed.width / scale), height: Math.round(changed.height / scale),
    }] }]);
    await page.reload();
    await expect(card(page)).toContainText('Якщо показати');
    await expect(card(page)).toHaveAttribute('data-manual-size', '');
    expect(await card(page).boundingBox()).toEqual(changed);
    await card(page).locator('.canvas-card').click();
    await grip(page).dblclick();
    await expect(card(page)).not.toHaveAttribute('data-manual-size', '');
    expect(await card(page).boundingBox()).toEqual(start);
    expect((await writes(page))[0].changes[0]).toMatchObject({ width: null, height: null });
    expect(errors).toEqual([]);
  });
}

test('standalone requirement keeps its stub and saved minimum size without a layout write on load', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('saved-size')) {
      sessionStorage.setItem('saved-size', JSON.stringify({ width: 200, height: 108, context_item_id: null }));
    }
  });
  await open(page, 'requirement', 1);
  const stub = card(page).locator('.ticket-stub');
  const before = await stub.boundingBox();
  const text = card(page).locator('.membrane-content');
  const small = await card(page).boundingBox();
  expect(small).toMatchObject({ width: 200, height: 108 });
  expect((await text.boundingBox()).x).toBeGreaterThan(before.x + before.width);
  expect(await text.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await writes(page)).toEqual([]);
  await drag(page, 180, 90);
  await page.mouse.up();
  await expect.poll(() => writes(page)).toHaveLength(1);
  await page.reload();
  await expect(card(page)).toContainText('Якщо показати');
  expect(await card(page).boundingBox()).toMatchObject({ width: 380, height: 198 });
  expect((await stub.boundingBox()).width).toBe(before.width);
  expect(await writes(page)).toEqual([]);
});

test('cancel restores Auto; extra height reveals text without changing width', async ({ page }) => {
  await open(page, 'hypothesis', 1);
  const start = await card(page).boundingBox();
  await drag(page, 80, 60);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(card(page)).not.toHaveAttribute('data-manual-size', '');
  expect(await card(page).boundingBox()).toEqual(start);
  expect(await writes(page)).toEqual([]);
  await drag(page, 0, 170 - start.height);
  await page.mouse.up();
  await expect.poll(async () => (await card(page).boundingBox()).height).toBe(170);
  const title = card(page).locator('.membrane-title');
  // Glyphs can overhang the line box. Compare the layout with and without
  // line-clamp instead of treating a few pixels of ink as a hidden line.
  const clipped = () => title.evaluate(el => {
    const height = el.clientHeight;
    el.style.webkitLineClamp = 'none';
    const fullHeight = el.clientHeight;
    el.style.removeProperty('-webkit-line-clamp');
    return height < fullHeight;
  });
  expect(await clipped()).toBe(true);
  await drag(page, 0, 320);
  await page.mouse.up();
  await expect.poll(async () => (await card(page).boundingBox()).height).toBe(490);
  expect(await clipped()).toBe(false);
  expect((await card(page).boundingBox()).width).toBe(start.width);
  await card(page).locator('[data-connection-handle="right"]').click();
  await expect(page.locator('[data-link-session]')).toBeVisible();
  await expect(grip(page)).toBeHidden();
});

test('the smallest motive at minimum zoom leaves the resize grip and all connection ports reachable', async ({ page }) => {
  await open(page, 'motive', .2);
  await drag(page, -75, -75);
  await page.mouse.up();
  await expect.poll(async () => (await card(page).boundingBox()).width).toBeCloseTo(44, 0);
  const targets = card(page).locator('[data-connection-handle], [data-resize-handle]');
  await expect(targets).toHaveCount(5);
  const obscured = await targets.evaluateAll(buttons => buttons.filter(button => {
    const r = button.getBoundingClientRect();
    return !button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }).map(button => button.getAttribute('aria-label')));
  expect(obscured).toEqual([]);
  await card(page).locator('[data-connection-handle="right"]').click();
  await expect(page.locator('[data-link-session]')).toBeVisible();
});

test('the wire follows the contour during preview and keyboard resize works independently', async ({ page }) => {
  await open(page, 'hypothesis', 1);
  const start = await card(page).boundingBox();
  // Sample the single wire just outside the original right edge.
  const hasWire = () => page.locator('[data-geometry-canvas]').evaluate((canvas, rect) => {
    const data = canvas.getContext('2d').getImageData(rect.x + rect.width + 16, rect.y, 3, rect.height).data;
    return data.some((value, i) => i % 4 === 3 && value > 150);
  }, start);
  await expect.poll(hasWire).toBe(true);
  await drag(page, 140, 0);
  await expect.poll(hasWire).toBe(false);
  await page.mouse.up();
  await expect.poll(async () => (await card(page).boundingBox()).width).toBe(start.width + 140);
  expect((await card(page).boundingBox()).height).toBe(start.height);
  await grip(page).focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await card(page).boundingBox()).height).toBe(start.height + 8);
  await page.keyboard.press('Enter');
  await expect.poll(hasWire).toBe(true);
  expect(await card(page).boundingBox()).toEqual(start);
});
