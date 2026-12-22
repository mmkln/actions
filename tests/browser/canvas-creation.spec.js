import { test, expect } from '@playwright/test';
import { THOUGHT_KINDS } from '../../src/domain/thought-kinds.js';

test.use({ viewport: { width: 1400, height: 900 } });
const writes = page => page.evaluate(() => window.creationWrites);
const menu = page => page.locator('.creation-menu');
const draft = page => page.locator('.creation-editor textarea');
const created = page => page.locator('[data-item-id="new"]');

async function open(page, query = '') {
  await page.goto('/tests/browser/fixtures/membrane.html' + query);
  await expect(page.locator('[data-lens="arrow"]')).toBeVisible();
}

test('right pan stays a pan; canceling a card or closing the menu never writes', async ({ page }) => {
  await open(page);
  await page.mouse.move(400, 370);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(450, 410, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await expect(menu(page)).toHaveCount(0);
  await page.mouse.click(1360, 100, { button: 'right' });
  await expect(menu(page)).toBeInViewport({ ratio: 1 });
  await expect(menu(page).getByText('Context')).toBeVisible();
  await page.keyboard.press('Enter');
  await draft(page).fill('Unsaved action');
  await page.keyboard.press('Escape');
  await expect(draft(page)).toHaveCount(0);
  await page.mouse.click(1360, 100, { button: 'right' });
  await page.mouse.click(200, 200);
  await expect(menu(page)).toHaveCount(0);
  expect(await writes(page)).toEqual({ creates: [], placements: [], layouts: [] });
});

test('in-context quick create snaps to the nearest cursor grid point at 47% zoom', async ({ page }, testInfo) => {
  await open(page);
  await page.mouse.click(405, 380, { button: 'right' });
  await expect(menu(page)).toContainText('Create in Upwork');
  const iconPositions = await menu(page).locator('button .icon:first-child')
    .evaluateAll(icons => icons.map(icon => icon.getBoundingClientRect().x + icon.getBoundingClientRect().width / 2));
  expect(Math.max(...iconPositions) - Math.min(...iconPositions)).toBeLessThan(1);
  await expect(menu(page).getByText('Context')).toHaveCount(0);
  await expect(page.locator('.creation-ghost')).toHaveAttribute('data-kind', 'action');
  await page.screenshot({ path: testInfo.outputPath('menu.png') });
  await menu(page).getByText('Action').click();
  await draft(page).fill('Підготувати портфоліо');
  await page.screenshot({ path: testInfo.outputPath('draft.png') });
  await page.keyboard.press('Enter');
  await expect(created(page)).toContainText('Підготувати портфоліо');
  const bounds = await created(page).boundingBox();
  expect(bounds.x + bounds.width / 2).toBeCloseTo(90 + 675 * .47, 1);
  expect(bounds.y + bounds.height / 2).toBeCloseTo(120 + 555 * .47, 1);
  const { placements, layouts } = await writes(page);
  expect(placements[0]).toMatchObject({
    kind: 'action', context_item_id: 'u', x: 675, y: 555, position_anchor: 'center',
  });
  expect(layouts).toEqual([]);
});

test('related typed thought retries only placement and inherits membership', async ({ page }) => {
  await open(page, '?retry');
  await page.mouse.click(174, 390, { button: 'right' });
  await expect(menu(page)).toContainText('Create related');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await menu(page).getByText('Hypothesis').click();
  await draft(page).fill('Test hypothesis');
  await page.keyboard.press('Enter');
  await expect(page.locator('.creation-editor [role="alert"]')).toContainText('not placed');
  await page.keyboard.press('Enter');
  await expect(created(page)).toHaveAttribute('data-lens', 'hexagon');
  const { creates, placements } = await writes(page);
  expect(creates).toEqual([{ kind: 'thought', title: 'Test hypothesis', parent: null, knowledgeKind: 'hypothesis' }]);
  expect(placements).toHaveLength(2);
  expect(placements[1]).toMatchObject({ source_item_id: 'item-0', context_item_id: 'u' });
});

test('existing-only search places once, closes and restores ordinary creation', async ({ page }) => {
  await open(page, '?existing');
  await page.mouse.click(405, 380, { button: 'right' });
  await menu(page).getByText('Add existing…').click();
  const input = page.locator('[data-resource-palette-input]');
  await input.fill('From catalog');
  await expect(page.locator('.resource-palette__create-entry')).toBeHidden();
  await page.getByRole('option', { name: 'Add From catalog to canvas' }).click();
  await expect(created(page)).toContainText('From catalog');
  await expect(input).toBeHidden();
  const { creates, placements } = await writes(page);
  expect(creates).toEqual([]);
  expect(placements).toMatchObject([{ resource_id: 'existing', context_item_id: 'u' }]);
  await page.locator('[data-resource-palette-launcher]').click();
  await expect(input).toHaveValue('');
  await input.fill('Other resource');
  await expect(page.locator('.resource-palette__create-entry')).toBeVisible();
});

test('light theme: keyboard submenu, back, multiline question and cancel', async ({ page }, testInfo) => {
  await open(page);
  await page.locator('[data-account-button]').click();
  await page.getByRole('radio', { name: 'Use light appearance' }).click();
  await page.locator('[data-account-button]').click();
  await page.mouse.click(405, 380, { button: 'right' });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(menu(page).getByRole('menuitem')).toHaveCount(THOUGHT_KINDS.length);
  await page.screenshot({ path: testInfo.outputPath('light.png') });
  await page.keyboard.press('ArrowLeft');
  await menu(page).getByText('Thought').click();
  const question = menu(page).getByRole('menuitem', { name: 'Question' });
  const questionIcon = await question.locator('svg').innerHTML();
  await question.hover();
  expect(await page.locator('.creation-ghost .icon').innerHTML()).toBe(questionIcon);
  await question.click();
  await draft(page).fill('Питання');
  expect(await page.locator('.creation-editor .membrane-label svg').innerHTML()).toBe(questionIcon);
  expect(await page.locator('[data-lens="text"] .membrane-content svg').first().innerHTML()).toBe(questionIcon);
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.insertText('другий рядок');
  await expect(draft(page)).toHaveValue('Питання\nдругий рядок');
  await page.keyboard.press('Escape');
  expect((await writes(page)).creates).toHaveLength(0);
});

for (const [kind, label, layout] of [
  ['conclusion', 'Conclusion', 'structured'], ['decision', 'Decision', 'structured'],
  ['quote', 'Quote', 'source'], ['observation', 'Observation', 'free'],
]) {
  test(`context menu creates a typed thought: ${kind}`, async ({ page }) => {
    await open(page);
    await page.mouse.click(405, 380, { button: 'right' });
    await menu(page).getByText('Thought').click();
    const option = menu(page).getByRole('menuitem', { name: label });
    await option.hover();
    await expect(page.locator('.creation-ghost')).toHaveAttribute('data-kind', kind);
    await expect(page.locator('.creation-ghost')).toHaveAttribute('data-layout', layout);
    await expect(page.locator('.creation-ghost .creation-outline')).toHaveCount(layout === 'structured' ? 1 : 0);
    const accent = await option.locator('svg').evaluate(el => getComputedStyle(el).color);
    await option.click();
    await draft(page).fill('Test ' + label);
    await expect(page.locator('.creation-editor__card')).toHaveAttribute('data-layout', layout);
    await page.keyboard.press('Enter');
    await expect(created(page)).toHaveAttribute('data-knowledge-kind', kind);
    await expect(created(page).locator('.membrane-node')).toHaveAttribute('data-layout', layout);
    await expect(created(page).getByRole('img', { name: label })).toHaveCSS('color', accent);
    const { creates, placements } = await writes(page);
    expect(creates).toMatchObject([{ kind: 'thought', knowledgeKind: kind }]);
    expect(placements).toMatchObject([{ kind: 'thought', context_item_id: 'u' }]);
  });
}

test('requirement preview, editor and saved ticket share their accent, shape and placement', async ({ page }) => {
  await open(page);
  await page.mouse.click(405, 380, { button: 'right' });
  const choice = menu(page).getByRole('menuitem', { name: 'Requirement' });
  await choice.hover();
  const accent = await choice.locator('svg').evaluate(el => getComputedStyle(el).color);
  await expect(page.locator('.creation-ghost .ticket-stub')).toHaveCSS('color', accent);
  await expect(page.locator('.creation-ghost[data-lens="ticket"] .creation-outline path')).toHaveCount(1);
  await choice.click();
  await draft(page).fill('Результат видно в перші 3 секунди');
  const editor = page.locator('.creation-editor__card');
  await expect(editor.locator('.ticket-stub svg')).toBeVisible();
  await expect(editor.locator('.ticket-stub')).toHaveCSS('color', accent);
  const before = await editor.boundingBox();
  await draft(page).press('Enter');
  await expect(created(page)).toHaveAttribute('data-lens', 'ticket');
  await expect(created(page).locator('.ticket-stub svg')).toHaveCount(1);
  await expect(created(page).locator('.ticket-stub')).toHaveCSS('color', accent);
  const after = await created(page).boundingBox();
  for (const key of ['width', 'height', 'x', 'y']) {
    expect(Math.abs(after[key] - before[key])).toBeLessThan(1);
  }
  expect((await writes(page)).placements).toMatchObject([{ kind: 'requirement', context_item_id: 'u' }]);
});

test('long result text keeps the measured capsule and cursor anchor on save', async ({ page }) => {
  await open(page);
  await page.mouse.click(405, 380, { button: 'right' });
  await menu(page).getByText('Thought').click();
  await menu(page).getByRole('menuitem', { name: 'Research result' }).click();
  const title = 'Після зміни вступу глядачі частіше залишалися до кінця демонстрації та переходили до наступного відео.';
  await draft(page).fill(title);
  const before = await page.locator('.creation-editor__card').boundingBox();
  await draft(page).press('Enter');
  await expect(created(page)).toHaveAttribute('data-lens', 'capsule');
  await expect(created(page).locator('.membrane-title')).toHaveAttribute('title', title);
  const after = await created(page).boundingBox();
  for (const key of ['width', 'height', 'x', 'y']) {
    expect(Math.abs(after[key] - before[key])).toBeLessThan(1);
  }
});
