import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { envelopeRow } from './helpers';

test('a visitor tries the app on invented data without signing in', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes(':55321')) requests.push(request.url());
  });
  await page.route('**/NBUStatService/**', (route) => route.fulfill({ json: [] }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Спробувати демо' }).click();
  await expect(page.getByRole('heading', { name: 'Привіт, Оля!' })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('Це демо');
  await expect(envelopeRow(page, 'Продукти')).toBeVisible();

  const links = page.getByRole('navigation', { name: 'Розділи' }).getByRole('link');
  for (let i = 0; i < (await links.count()); i++) {
    await links.nth(i).click();
    await expect(page.locator('main h1').first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  }

  // The last section is the settings: an invite needs the server and says so.
  await page.getByRole('button', { name: 'Створити запрошення' }).click();
  await expect(page.getByText('У демо це не працює')).toBeVisible();
  expect(requests).toEqual([]);

  await page.getByRole('button', { name: 'Вийти з демо' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('an expense in the demo changes its envelope until the page is reloaded', async ({ page }) => {
  await page.route('**/NBUStatService/**', (route) => route.fulfill({ json: [] }));
  await page.goto('/login');
  await page.getByRole('button', { name: 'Спробувати демо' }).click();
  const row = envelopeRow(page, 'Продукти');
  await expect(row).toBeVisible();
  const before = await row.innerText();

  await page.getByRole('button', { name: 'Додати витрату' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Сума, ₴').fill('100');
  await dialog.getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Продукти' }).click();
  await dialog.getByRole('button', { name: 'Записати' }).click();
  await expect(dialog).toBeHidden();
  await expect(row).not.toHaveText(before, { useInnerText: true });

  await page.reload();
  await expect(row).toHaveText(before, { useInnerText: true });
});
