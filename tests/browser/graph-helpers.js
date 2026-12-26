import { expect } from '@playwright/test';

export const fixture = '/tests/browser/fixtures/dependencies.html';
export const calls = (page) => page.evaluate(() => window.graphFixture.calls);
export const title = (page) => page.locator('#dep-details h1');
export const editor = (page) => page.locator('#dep-overlay');
export const port = (page) => page.locator('#dep-port');
export const node = (page, id) => page.locator('[data-action-id=' + id + ']');
export const kind = (page, type) => editor(page).locator('[data-kind=' + type + ']');
export async function pick(page, query) {
  await port(page).click();
  const field = editor(page).locator('input');
  await expect(field).toBeFocused();
  await field.fill(query);
  await field.press('Enter');
}
export async function drag(page, to) {
  const box = await port(page).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}
