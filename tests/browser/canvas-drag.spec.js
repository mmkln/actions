import { expect, test } from '@playwright/test';

const card = page => page.locator('[data-item-id="item-0"]');
const xOf = locator => locator.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).e);
const camera = page => xOf(page.locator('[data-canvas-world]'));
const writes = page => page.evaluate(() => window.layoutWrites);
const url = '/tests/browser/fixtures/membrane.html?links&scale=0.6&free';

async function drag(page, dx, release = true) {
  const box = await card(page).boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 3 });
  if (release) await page.mouse.up();
}

async function holdSave(page) {
  await page.evaluate(() => {
    window.saveLayout = () => new Promise((resolve, reject) => {
      window.finishLayout = status => {
        delete window.saveLayout;
        if (status === 200) resolve({ revision: 2 });
        else reject(Object.assign(new Error('Save failed'), { status }));
      };
    });
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto(url);
  await expect(card(page)).toContainText('відео на ютуб');
  await expect.poll(() => xOf(card(page))).toBe(50);
});

for (const button of ['left', 'right']) {
  test(button + ': release after losing capture still commits exactly once', async ({ page }) => {
    await page.evaluate(() => {
      window.addEventListener('pointerdown', e => { window.dragId = e.pointerId; }, { once: true });
    });
    if (button === 'left') await drag(page, 60, false);
    else {
      await page.mouse.move(930, 390);
      await page.mouse.down({ button });
      await page.mouse.move(990, 390, { steps: 3 });
    }
    await page.locator('[data-canvas-viewport]').evaluate(el => {
      if (!el.hasPointerCapture(window.dragId)) throw Error('Expected pointer capture');
      el.releasePointerCapture(window.dragId);
    });
    await page.mouse.up({ button });
    if (button === 'left') {
      await expect.poll(() => writes(page)).toHaveLength(1);
      expect((await writes(page))[0].changes[0].x).toBe(150);
      await expect.poll(() => xOf(card(page))).toBe(150);
    } else {
      await expect.poll(() => camera(page)).toBe(150);
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('actions:canvas-camera:v1:navigation-test')).x)).toBe(150);
      expect(await writes(page)).toHaveLength(0);
    }
  });
}

test('right pan captures before the first move outside the viewport', async ({ page }) => {
  await page.mouse.move(65, 400);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(-45, 400);
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => camera(page)).toBe(-20);
});

test('browser Back preserves the last visible pan even before release', async ({ page }) => {
  await page.evaluate(() => history.pushState(null, '', '#pan'));
  await page.mouse.move(930, 390);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(990, 390);
  await expect.poll(() => camera(page)).toBe(150);
  await page.goBack();
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => camera(page)).toBe(150);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('actions:canvas-camera:v1:navigation-test')).x)).toBe(150);
});

test('failed save does not reset a pan or discard a newer drop, Retry uses fresh revision', async ({ page }) => {
  await holdSave(page);
  await drag(page, 60);
  await drag(page, 60);
  await page.mouse.move(930, 390);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(990, 390);
  await page.evaluate(() => {
    window.layoutSnapshot = () => ({ revision: 4 });
    window.finishLayout(503);
  });
  await expect(page.locator('[data-layout-retry]')).toBeVisible();
  expect(await camera(page)).toBe(150);
  await page.mouse.move(1020, 390);
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => xOf(card(page))).toBe(250);
  await page.locator('[data-layout-retry]').click();
  await expect.poll(() => writes(page)).toHaveLength(2);
  expect((await writes(page))[1]).toMatchObject({ baseRevision: 4, changes: [{ x: 250 }] });
  expect(await camera(page)).toBe(180);
});

test('a late successful save cannot move an active drag or undo a resize', async ({ page }) => {
  await holdSave(page);
  await drag(page, 60);
  await drag(page, 60, false);
  await page.evaluate(() => window.finishLayout(200));
  await expect.poll(() => xOf(card(page))).toBe(250);
  await page.mouse.up();
  const grip = card(page).locator('[data-resize-handle]');
  await grip.focus();
  await grip.press('ArrowRight');
  await expect.poll(() => writes(page)).toHaveLength(3);
  expect((await writes(page))[2].changes[0]).toMatchObject({ x: 250, width: expect.any(Number) });
});

for (const keepMine of [false, true]) {
  test('409 on the same card: ' + (keepMine ? 'keep local' : 'use saved'), async ({ page }) => {
    await holdSave(page);
    await drag(page, 60);
    await page.evaluate(() => {
      window.layoutSnapshot = items => {
        items[0].x = 95;
        return { items, revision: 7 };
      };
      window.finishLayout(409);
    });
    await expect(page.locator('[data-layout-retry]')).toHaveText('Keep mine');
    expect(await writes(page)).toHaveLength(1);
    await expect.poll(() => xOf(card(page))).toBe(150);
    await page.locator(keepMine ? '[data-layout-retry]' : '[data-layout-saved]').click();
    await expect(page.locator('[data-layout-status]')).toBeHidden();
    await expect.poll(() => xOf(card(page))).toBe(keepMine ? 150 : 95);
    const saved = await writes(page);
    expect(saved).toHaveLength(keepMine ? 2 : 1);
    if (keepMine) expect(saved[1]).toMatchObject({ baseRevision: 7, changes: [{ x: 150 }] });
  });
}

test('409 on another card waits for the active drag and rebases only the latest drop', async ({ page }) => {
  await holdSave(page);
  await drag(page, 60);
  await drag(page, 60, false);
  await page.evaluate(() => {
    window.layoutSnapshot = items => {
      items[1].x = 605;
      window.snapshotRead = true;
      return { revision: 8, items };
    };
    window.finishLayout(409);
  });
  await page.waitForFunction(() => window.snapshotRead);
  await expect(card(page)).toHaveClass(/is-dragging/);
  expect(await writes(page)).toHaveLength(1);
  await page.mouse.up();
  await expect.poll(() => writes(page)).toHaveLength(2);
  expect((await writes(page))[1]).toMatchObject({ baseRevision: 8, changes: [{ x: 250 }] });
  await expect.poll(() => xOf(page.locator('[data-item-id="item-1"]'))).toBe(605);
  await expect.poll(() => xOf(card(page))).toBe(250);
});

test('retry after lost response does not write an already accepted position twice', async ({ page }) => {
  await holdSave(page);
  await drag(page, 60);
  await page.evaluate(() => {
    window.layoutSnapshot = items => {
      items[0].x = 150;
      window.snapshotRead = true;
      return { items, revision: 2 };
    };
    window.finishLayout(0);
  });
  await page.locator('[data-layout-retry]').click();
  await page.waitForFunction(() => window.snapshotRead);
  await expect(page.locator('#app')).not.toHaveAttribute('data-layout-saving');
  expect(await writes(page)).toHaveLength(1);
  expect(await xOf(card(page))).toBe(150);
});
