import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createHousehold, envelopeRow, signUp } from './helpers';

test('the month plan shows how income was split and what was spent of it', async ({ browser }) => {
  const page = await signUp(browser, 'Plan');
  await createHousehold(page, 'Аня');

  const plan = page.locator('kp-month-plan');
  await page.getByRole('link', { name: 'Звіти' }).first().click();
  await expect(plan).toContainText('За цей період дохід не розподіляли');

  await page.getByRole('link', { name: 'Огляд' }).first().click();

  // The starter template gives groceries 25%.
  await page.getByRole('button', { name: 'Додати дохід' }).click();
  const income = page.getByRole('dialog');
  await income.getByLabel('Сума').fill('40 000');
  await income.getByLabel('Джерело').fill('Зарплата');
  await income.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(income).toBeHidden();
  await page.getByRole('link', { name: 'Доходи', exact: true }).first().click();
  await page.getByRole('link', { name: 'Зарплата', exact: true }).click();
  await page.locator('kp-distribute-form').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Зарплата', exact: true }).click();
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByText('Дохід повністю розподілено')).toBeVisible();

  for (const [sum, envelope] of [
    ['12000', 'Продукти'],
    ['300', 'Транспорт'],
  ]) {
    await page.getByRole('button', { name: 'Додати витрату' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Сума, ₴').fill(sum);
    await dialog.getByRole('combobox').click();
    await page.getByRole('option', { name: envelope }).click();
    await dialog.getByRole('button', { name: 'Записати' }).click();
    await expect(dialog).toBeHidden();
  }

  // The overview shows the same month on the envelope's row.
  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await expect(envelopeRow(page, 'Продукти')).toContainText(
    /−2\s000\s₴\s*витрачено 12\s000\s₴ з 10\s000\s₴/,
  );

  await page.getByRole('link', { name: 'Звіти' }).first().click();
  await expect(plan).toContainText(/Розподілено\s*40\s000\s₴\s*100% доходу/);
  await expect(plan).toContainText(/Витрачено\s*12\s300\s₴\s*31% плану/);
  const groceries = plan.getByRole('listitem').filter({ hasText: 'Продукти' });
  await expect(groceries).toContainText(/10\s000\s₴ · 25% плану/);
  await expect(groceries).toContainText(/витрачено 12\s000\s₴ \(120%\)/);
  await expect(groceries).toContainText(/понад план на 2\s000\s₴/);

  const { violations } = await new AxeBuilder({ page }).include('kp-month-plan').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});
