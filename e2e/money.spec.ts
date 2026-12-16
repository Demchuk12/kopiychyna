import { expect, test } from '@playwright/test';
import { createHousehold, envelopeRow, signUp } from './helpers';

test('an overspent envelope asks for attention, and a transfer covers it', async ({ browser }) => {
  const page = await signUp(browser, 'Ann');
  await createHousehold(page, 'Аня');

  // Spend from an empty envelope.
  await page.getByRole('button', { name: 'Додати витрату' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Сума, ₴').fill('300');
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Транспорт' }).click();
  await dialog.getByRole('button', { name: 'Записати' }).click();
  await expect(envelopeRow(page, 'Транспорт')).toContainText('−300 ₴');

  // A second expense right away: the form keeps today's date.
  await page.getByRole('button', { name: 'Додати витрату' }).first().click();
  await expect(dialog.getByLabel('Дата')).not.toHaveValue('');
  await dialog.getByLabel('Сума, ₴').fill('50');
  await dialog.getByRole('button', { name: 'Записати' }).click();
  await expect(envelopeRow(page, 'Транспорт')).toContainText('−350 ₴');
  const attention = page.locator('kp-attention-list');
  await expect(attention).toContainText(/Транспорт\s*у мінусі на 350\s₴/);

  // Put money in, distributing by hand into one envelope.
  await page.goto('/incomes');
  await page.getByRole('button', { name: 'Додати дохід' }).click();
  await page.getByRole('dialog').getByLabel('Сума').fill('1000');
  await page.getByRole('dialog').getByLabel('Джерело').fill('Подарунок');
  await page.getByRole('dialog').getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page).toHaveURL(/\/incomes$/);
  await expect(page.getByRole('listitem').filter({ hasText: 'Подарунок' })).toContainText(
    'не розподілено 1 000 ₴',
  );
  await page.getByRole('link', { name: 'Подарунок', exact: true }).click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]{36}$/);
  const distribution = page.locator('kp-distribute-form');
  await expect(distribution.getByText('Залишок: 1 000 ₴')).toBeVisible();
  await expect(distribution.getByRole('button', { name: 'Зберегти', exact: true })).toBeDisabled();
  // Only the line in hand offers the rest.
  const rest = distribution.getByRole('button', { name: 'Решту сюди' });
  await expect(rest).toHaveCount(0);
  await distribution.getByRole('textbox', { name: 'Продукти, ₴' }).fill('400');
  await distribution.getByRole('textbox', { name: 'Кафе й розваги, ₴' }).click();
  await expect(rest).toHaveCount(1);
  await rest.click();
  const cafe = distribution.getByRole('textbox', { name: 'Кафе й розваги, ₴' });
  await expect(cafe).toHaveValue('600');
  await distribution.getByRole('textbox', { name: 'Продукти, ₴' }).fill('');
  await cafe.fill('1000');
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByText('Дохід повністю розподілено')).toBeVisible();

  // The row now proposes the envelope with money; follow it.
  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await attention
    .getByRole('link', { name: 'Перекласти з «Кафе й розваги» у «Транспорт»' })
    .click();
  const transfer = page.getByRole('dialog');
  await expect(transfer.getByLabel('Сума, ₴')).toHaveValue('350');
  await transfer.getByRole('button', { name: 'Перекласти' }).click();
  await expect(page.getByText('Гроші перекладено')).toBeVisible();

  await page.getByRole('link', { name: 'До огляду' }).click();
  await expect(envelopeRow(page, 'Транспорт')).toContainText('0 ₴');
  await expect(envelopeRow(page, 'Кафе й розваги')).toContainText('650 ₴');
  await expect(page.getByRole('heading', { name: 'Потребує уваги' })).toHaveCount(0);

  // Savings do not count as money to spend.
  await expect(page.locator('kp-overview-summary')).toContainText(/Можна витратити\s*650\s₴/);
});

test('dollars go into a dollar envelope at the rate actually paid', async ({ browser }) => {
  const page = await signUp(browser, 'Ann');
  await createHousehold(page, 'Аня');

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Новий конверт' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Назва').fill('Долари');
  await dialog.getByRole('radio', { name: 'Відкладення' }).click();
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'USD' }).click();
  await dialog.getByRole('button', { name: 'Зберегти' }).click();
  await expect(page.locator('.list').first()).toContainText('Долари');

  await page.goto('/incomes');
  await page.getByRole('button', { name: 'Додати дохід' }).click();
  await page.getByRole('dialog').getByLabel('Сума').fill('8200');
  await page.getByRole('dialog').getByLabel('Джерело').fill('Премія');
  await page.getByRole('dialog').getByRole('button', { name: 'Зберегти', exact: true }).click();
  await page.getByRole('link', { name: 'Премія', exact: true }).click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]{36}$/);
  await page.getByRole('textbox', { name: 'Долари, ₴' }).fill('8200');
  // NBU rate 40 suggests 205 $; the bank actually gave 200 $.
  const received = page.getByRole('textbox', { name: 'Долари отримає, $' });
  await expect(received).toHaveValue('205');
  await received.fill('200');
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByText('Дохід повністю розподілено')).toBeVisible();

  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await expect(envelopeRow(page, 'Долари')).toContainText('200 $');
});

test('available funds include the remaining balances of multiple incomes', async ({ browser }) => {
  const page = await signUp(browser, 'Pool');
  await createHousehold(page, 'Аня');
  await page.goto('/incomes');

  for (const [source, amount] of [
    ['Подарунок', '600'],
    ['Премія', '400'],
  ]) {
    await page.getByRole('button', { name: 'Додати дохід' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Сума').fill(amount);
    await dialog.getByLabel('Джерело').fill(source);
    await dialog.getByRole('button', { name: 'Зберегти', exact: true }).click();
    await expect(dialog).toBeHidden();
  }

  await page.getByRole('link', { name: 'Подарунок', exact: true }).click();
  await page.getByRole('textbox', { name: 'Транспорт, ₴' }).fill('100');
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByText('Залишок: 500 ₴')).toBeVisible();

  await page.getByRole('link', { name: 'До доходів' }).click();
  await page.getByRole('link', { name: 'Розподілити доступні 900 ₴' }).click();
  await expect(page.getByText('Залишок: 900 ₴')).toBeVisible();
  await page.getByRole('textbox', { name: 'Продукти, ₴' }).fill('900');
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.locator('kp-distribute-form')).toHaveCount(0);

  await page.getByRole('link', { name: 'До доходів' }).click();
  await expect(page.getByText('розподілено', { exact: true })).toHaveCount(2);
  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await expect(envelopeRow(page, 'Продукти')).toContainText('900 ₴');
  await expect(envelopeRow(page, 'Транспорт')).toContainText('100 ₴');
});
