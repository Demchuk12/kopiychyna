import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createHousehold, envelopeRow, signUp } from './helpers';

test('a recurring payment is announced on its day and recorded only when confirmed', async ({
  browser,
}) => {
  const page = await signUp(browser, 'Recurring');
  await createHousehold(page, 'Аня');
  const due = page.locator('kp-attention-list');
  await expect(due.getByRole('heading')).toHaveCount(0);

  // A monthly bill, first due today.
  await page.getByRole('link', { name: 'Регулярні' }).first().click();
  await expect(page.getByText('Регулярних платежів ще немає')).toBeVisible();
  await page.getByRole('button', { name: 'Додати платіж' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Назва').fill('Інтернет');
  await dialog.getByLabel('Звична сума, ₴').fill('300');
  await dialog.getByRole('combobox', { name: 'З конверта' }).click();
  await page.getByRole('option', { name: /Комуналка/ }).click();
  await dialog.getByRole('button', { name: 'Зберегти' }).click();
  await expect(dialog).toBeHidden();
  const item = page.getByRole('listitem').filter({ hasText: 'Інтернет' });
  await expect(item).toContainText(/Комуналка · щомісяця/);
  await expect(item).toContainText(/300\s₴/);

  // And a salary.
  await page.getByRole('button', { name: 'Додати платіж' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Що це' }).click();
  await page.getByRole('option', { name: 'Дохід' }).click();
  await dialog.getByLabel('Назва').fill('Зарплата');
  await dialog.getByLabel('Звична сума, ₴').fill('40 000');
  await dialog.getByRole('button', { name: 'Зберегти' }).click();
  await expect(dialog).toBeHidden();

  // Nothing is recorded until someone confirms: the overview only reminds.
  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await expect(due).toContainText(/Інтернет · 300\s₴\s*Комуналка · сьогодні/);
  await expect(envelopeRow(page, 'Комуналка')).toContainText('0 ₴');
  const { violations } = await new AxeBuilder({ page }).include('kp-attention-list').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  // This month's bill came out higher.
  await due.getByRole('button', { name: 'Записати «Інтернет»' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Сума цього разу, ₴').fill('315');
  await dialog.getByRole('button', { name: 'Записати', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(envelopeRow(page, 'Комуналка')).toContainText('−315 ₴');
  await expect(due.getByRole('listitem').filter({ hasText: 'Інтернет' })).toHaveCount(0);
  await expect(due).toContainText(/Комуналка\s*у мінусі на 315\s₴/);

  // Recording salary leaves the full amount available for manual distribution.
  await due.getByRole('button', { name: 'Записати «Зарплата»' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Записати', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(due.getByRole('listitem').filter({ hasText: 'Зарплата' })).toHaveCount(0);
  await expect(due).toContainText(/Нерозподілений дохід\s*40\s000\s₴/);
  await page.getByRole('link', { name: 'Доходи', exact: true }).first().click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Зарплата' })).toContainText(
    'не розподілено 40 000 ₴',
  );
});

test('an overdue payment says so in the list', async ({ browser }) => {
  const page = await signUp(browser, 'Overdue');
  await createHousehold(page, 'Аня');
  await page.goto('/recurring');
  await page.getByRole('button', { name: 'Додати платіж' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Назва').fill('Оренда');
  await dialog.getByLabel('Звична сума, ₴').fill('14 000');
  const date = dialog.locator('vd-date-picker input').first();
  await date.fill('01.12.2025');
  await date.press('Tab');
  await dialog.getByRole('button', { name: 'Зберегти' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('listitem').filter({ hasText: 'Оренда' })).toContainText(
    'прострочено з 1 грудня',
  );
});

test('a payment can be skipped this time', async ({ browser }) => {
  const page = await signUp(browser, 'Skip');
  await createHousehold(page, 'Аня');
  await page.goto('/recurring');
  await page.getByRole('button', { name: 'Додати платіж' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Назва').fill('Спортзал');
  await dialog.getByLabel('Звична сума, ₴').fill('900');
  await dialog.getByRole('combobox', { name: 'Як часто' }).click();
  await page.getByRole('option', { name: 'Щотижня' }).click();
  await dialog.getByRole('button', { name: 'Зберегти' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('link', { name: 'Огляд' }).first().click();
  const due = page.locator('kp-attention-list');
  await due.getByRole('button', { name: 'Пропустити' }).click();
  await expect(page.getByText('«Спортзал» цього разу пропущено.')).toBeVisible();
  await expect(due.getByRole('heading')).toHaveCount(0);

  await page.goto('/recurring');
  await expect(page.getByRole('listitem').filter({ hasText: 'Спортзал' })).toContainText(
    'щотижня · наступний',
  );
});
