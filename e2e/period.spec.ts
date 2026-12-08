import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createHousehold, signUp } from './helpers';

test('reports cover a chosen period: presets, arrows and custom dates', async ({ browser }) => {
  const page = await signUp(browser, 'Period');
  await createHousehold(page, 'Аня');

  await page.getByRole('button', { name: 'Додати витрату' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Сума, ₴').fill('500');
  await dialog.getByRole('button', { name: 'Записати' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('link', { name: 'Звіти' }).first().click();
  const spending = page.locator('vd-stat').filter({ hasText: 'Витрати' });
  const now = new Date();
  const year = String(now.getFullYear());
  await expect(page.getByRole('button', { name: 'Цей місяць' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(spending).toContainText('500');

  await page.getByRole('button', { name: 'Минулий місяць' }).click();
  await expect(spending).toContainText(/^Витрати\s*0\s₴/);
  await expect(page.getByText('За цей період витрат не було')).toBeVisible();

  await page.getByRole('button', { name: 'Цей рік' }).click();
  await expect(page.locator('.month')).toHaveText(new RegExp(`^${year}`));
  await expect(spending).toContainText('500');
  await expect(page.getByRole('button', { name: 'Наступний рік' })).toBeDisabled();
  await page.getByRole('button', { name: 'Попередній рік' }).click();
  await expect(page.locator('.month')).toHaveText(new RegExp(`^${Number(year) - 1}`));
  await expect(page.getByRole('button', { name: 'Цей рік' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  await page.getByRole('button', { name: 'Свій період' }).click();
  const range = page.getByRole('group', { name: 'Свій період' });
  await expect(range).toBeVisible();
  await expect(page.getByRole('button', { name: 'Попередній рік' })).toHaveCount(0);

  // From the first of this month to today: the expense is back in.
  const pad = (n: number) => String(n).padStart(2, '0');
  const month = `${pad(now.getMonth() + 1)}.${year}`;
  await range.getByLabel('Від').fill(`01.${month}`);
  await range.getByLabel('Від').press('Tab');
  await range.getByLabel('До').fill(`${pad(now.getDate())}.${month}`);
  await range.getByLabel('До').press('Tab');
  await expect(spending).toContainText('500');

  const { violations } = await new AxeBuilder({ page }).include('main').analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
});
