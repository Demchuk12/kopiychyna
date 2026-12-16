import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createHousehold, envelopeRow, signUp } from './helpers';

async function addExpense(page: Page, sum: string, envelope: string, note: string) {
  await page.getByRole('button', { name: 'Додати витрату' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Сума, ₴').fill(sum);
  await dialog.getByRole('combobox').first().click();
  await page.getByRole('option', { name: envelope }).click();
  await dialog.getByLabel('Нотатка').fill(note);
  await dialog.getByRole('button', { name: 'Записати' }).click();
  await expect(dialog).toBeHidden();
}

test('entries are found, corrected and deleted', async ({ browser }) => {
  const page = await signUp(browser, 'Entries');
  await createHousehold(page, 'Аня');
  await addExpense(page, '300', 'Транспорт', 'Таксі');
  await expect(page.getByText('Конверт тепер у мінусі на 300 ₴.')).toBeVisible();
  await addExpense(page, '900', 'Продукти', 'Сільпо');

  await page.getByRole('link', { name: 'Усі записи' }).click();
  await expect(page).toHaveURL(/\/entries$/);
  const rows = page.locator('kp-activity-list').getByRole('listitem');
  await expect(rows).toHaveCount(2);
  const search = page.getByRole('searchbox', { name: 'Пошук записів' });
  await search.fill('сільпо');
  await expect(rows).toHaveCount(1);
  await search.fill('немає такого');
  await expect(page.getByText('Нічого не знайдено')).toBeVisible();
  await search.fill('');
  await page.getByRole('radio', { name: 'Доходи' }).check();
  await expect(rows).toHaveCount(0);
  await page.getByRole('radio', { name: 'Усі' }).check();

  // The wrong sum and envelope are corrected in place.
  await page.getByRole('button', { name: 'Дії із записом: Транспорт' }).click();
  await page.getByRole('menuitem', { name: 'Змінити' }).click();
  const dialog = page.getByRole('dialog', { name: 'Зміна витрати' });
  await expect(dialog.getByLabel('Сума, ₴')).toHaveValue('300');
  await expect(dialog.getByLabel('Нотатка')).toHaveValue('Таксі');
  await dialog.getByLabel('Сума, ₴').fill('');
  await dialog.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(dialog.getByText('Введіть суму більшу за нуль.')).toBeVisible();
  await dialog.getByLabel('Сума, ₴').fill('250');
  await dialog.getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Кафе й розваги' }).click();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await dialog.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(dialog).toBeHidden();
  await expect(rows.filter({ hasText: 'Таксі' })).toContainText('250 ₴');

  await page.getByRole('button', { name: 'Дії із записом: Продукти' }).click();
  await page.getByRole('menuitem', { name: 'Видалити' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Видалити' }).click();
  await expect(rows).toHaveCount(1);

  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await expect(envelopeRow(page, 'Кафе й розваги')).toContainText('−250 ₴');
  await expect(envelopeRow(page, 'Транспорт')).not.toContainText('−');
});

test('an income is corrected, but not below what is in envelopes', async ({ browser }) => {
  const page = await signUp(browser, 'Correct');
  await createHousehold(page, 'Аня');
  await page.getByRole('button', { name: 'Додати дохід' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Сума').fill('1000');
  await dialog.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(dialog.getByText('Вкажіть, звідки гроші.')).toBeVisible();
  await dialog.getByLabel('Джерело').fill('Премія');
  await dialog.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(dialog).toBeHidden();

  // The shared distribution asks before dropping typed sums too.
  const leave = page.getByRole('alertdialog', { name: 'Вийти без збереження?' });
  await page.getByRole('link', { name: 'Розподілити', exact: true }).click();
  await page.getByRole('textbox', { name: 'Продукти, ₴' }).fill('5');
  await page.getByRole('link', { name: 'До доходів' }).click();
  await leave.getByRole('button', { name: 'Вийти' }).click();
  await page.getByRole('link', { name: 'Премія', exact: true }).click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]{36}$/);

  // Typed sums are not lost by a stray tap.
  await page.getByRole('textbox', { name: 'Продукти, ₴' }).fill('100');
  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await leave.getByRole('button', { name: 'Залишитися' }).click();
  await expect(page.getByRole('textbox', { name: 'Продукти, ₴' })).toHaveValue('100');
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByText('Уже розподілено')).toBeVisible();

  await page.getByRole('button', { name: 'Дії із записом: Премія' }).click();
  await page.getByRole('menuitem', { name: 'Змінити' }).click();
  dialog = page.getByRole('dialog', { name: 'Зміна доходу' });
  await dialog.getByLabel('Сума').fill('10');
  await dialog.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(dialog.getByText(/менше не можна/)).toBeVisible();
  await dialog.getByLabel('Сума').fill('1200');
  await dialog.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('kp-distribute-page .sums')).toContainText('1 200 ₴');

  // Leaving for good drops them.
  await page.getByRole('textbox', { name: 'Продукти, ₴' }).fill('1');
  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await leave.getByRole('button', { name: 'Вийти' }).click();
  await expect(page.getByRole('heading', { name: 'Привіт, Аня!' })).toBeVisible();
});

test('a phone reaches every section, and its tabs fit', async ({ browser }) => {
  const page = await signUp(browser, 'More', {
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  await createHousehold(page, 'Аня');
  const bar = page.locator('.tabbar');
  const widths = await bar.evaluate((el) =>
    [...el.querySelectorAll('.tab span')].map((s) => [s.scrollWidth, s.clientWidth]),
  );
  for (const [needed, given] of widths) expect(needed).toBeLessThanOrEqual(given);

  for (const name of ['Записи', 'Рахунки', 'Регулярні платежі', 'Помічник', 'Налаштування']) {
    await bar.getByRole('button', { name: 'Ще' }).click();
    await page.getByRole('menuitem', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(bar.locator('.more')).toHaveClass(/active/);
  }
});
