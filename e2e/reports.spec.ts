import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test } from '@playwright/test';
import { createHousehold, signUp } from './helpers';

test('the month ring shows where money went and where it came from', async ({ browser }) => {
  const page = await signUp(browser, 'Ring');
  await createHousehold(page, 'Аня');

  for (const [sum, envelope] of [
    ['300', 'Транспорт'],
    ['900', 'Продукти'],
  ]) {
    await page.getByRole('button', { name: 'Додати витрату' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Сума, ₴').fill(sum);
    await dialog.getByRole('combobox').click();
    await page.getByRole('option', { name: envelope }).click();
    await dialog.getByRole('button', { name: 'Записати' }).click();
    await expect(dialog).toBeHidden();
  }
  await page.getByRole('button', { name: 'Додати дохід' }).click();
  await page.getByRole('dialog').getByLabel('Сума').fill('20000');
  await page.getByRole('dialog').getByLabel('Джерело').fill('Зарплата');
  await page.getByRole('dialog').getByRole('button', { name: 'Зберегти й розподілити' }).click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]{36}$/);

  await page.getByRole('link', { name: 'Звіти' }).first().click();
  const ring = page.locator('kp-month-breakdown');
  await expect(ring.getByRole('listitem')).toHaveText([
    /Продукти: 900\s₴, 75%/,
    /Транспорт: 300\s₴, 25%/,
  ]);
  await expect(ring.locator('.vd-donut__center')).toContainText('1 200 ₴');

  await ring.getByRole('radio', { name: 'Надходження' }).check();
  await expect(ring.getByRole('listitem')).toHaveText([/Зарплата: 20\s000\s₴, 100%/]);
  const { violations } = await new AxeBuilder({ page }).include('kp-month-breakdown').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('an iPhone gets the steps to install, and "Not now" hides them', async ({ browser }) => {
  const page = await signUp(browser, 'Phone', devices['iPhone 14']);
  await createHousehold(page, 'Аня');

  const card = page.locator('kp-install-card');
  await expect(card).toContainText('Натисніть «Поділитися»');
  await expect(card).toContainText('На початковий екран');
  const { violations } = await new AxeBuilder({ page }).include('kp-install-card').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  await card.getByRole('button', { name: 'Не зараз' }).click();
  await expect(card.locator('section')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('kp-overview-summary')).toBeVisible();
  await expect(card.locator('section')).toHaveCount(0);

  // Settings keep the steps for later.
  await page.goto('/settings');
  await expect(page.locator('kp-install-card')).toContainText('Натисніть «Поділитися»');
});
