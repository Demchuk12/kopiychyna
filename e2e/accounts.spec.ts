import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createHousehold, signUp } from './helpers';

test('accounts keep their balances through an expense and a transfer', async ({ browser }) => {
  const page = await signUp(browser, 'Accounts');
  await createHousehold(page, 'Аня');

  await page.getByRole('link', { name: 'Рахунки' }).first().click();
  await expect(page.getByText('Ще немає рахунків')).toBeVisible();

  const addAccount = async (name: string, kind: string, opening: string) => {
    await page.locator('main').getByRole('button', { name: 'Додати рахунок' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Назва').fill(name);
    await dialog.getByRole('combobox', { name: 'Тип' }).click();
    await page.getByRole('option', { name: kind }).click();
    await dialog.getByRole('textbox', { name: /Залишок на початку/ }).fill(opening);
    await dialog.getByRole('button', { name: 'Зберегти' }).click();
    await expect(dialog).toBeHidden();
  };
  await addAccount('Карта', 'Дебетова карта', '1000');
  await addAccount('Гаманець', 'Готівка', '0');

  await page.getByRole('button', { name: 'Додати витрату' }).first().click();
  const expense = page.getByRole('dialog');
  await expense.getByLabel('Сума, ₴').fill('200');
  await expense.getByRole('combobox', { name: 'З рахунку' }).click();
  await page.getByRole('option', { name: 'Карта' }).click();
  await expense.getByRole('button', { name: 'Записати' }).click();
  await expect(expense).toBeHidden();

  await page.getByRole('button', { name: 'Переказ' }).click();
  const transfer = page.getByRole('dialog');
  await transfer.getByRole('combobox', { name: 'Куди' }).click();
  await page.getByRole('option', { name: 'Гаманець' }).click();
  await transfer.getByLabel('Сума, ₴').fill('300');
  await transfer.getByRole('button', { name: 'Перекласти' }).click();
  await expect(transfer).toBeHidden();

  const cards = page.locator('main kp-account-card');
  await expect(cards.filter({ hasText: 'Карта' })).toContainText('500 ₴');
  await expect(cards.filter({ hasText: 'Гаманець' })).toContainText('300 ₴');
  await expect(page.getByText('Карта → Гаманець')).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).include('main').analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);

  // The next expense starts from the account used last.
  await page.getByRole('button', { name: 'Додати витрату' }).first().click();
  await expect(page.getByRole('dialog').getByRole('combobox', { name: 'З рахунку' })).toContainText(
    'Карта',
  );
});
