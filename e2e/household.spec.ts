import { expect, test } from '@playwright/test';
import { createHousehold, envelopeCard, signUp } from './helpers';

test('two people share one budget and see each other’s entries live', async ({ browser }) => {
  // Ann creates the budget and invites Bob.
  const ann = await signUp(browser, 'Ann');
  await createHousehold(ann, 'Аня');
  await expect(ann.locator('kp-envelope-card')).toHaveCount(7);

  await ann.getByRole('link', { name: 'Налаштування' }).first().click();
  await ann.getByRole('button', { name: 'Створити запрошення' }).click();
  const code = (await ann.locator('.code').textContent())?.trim() ?? '';
  expect(code).toMatch(/^[A-Z2-9]{8}$/);

  // Bob opens the invite link, signs in and joins.
  const bob = await signUp(browser, 'Bob', { path: `/join/${code}` });
  await expect(
    bob.getByRole('heading', { name: 'Вас запросили до спільного бюджету' }),
  ).toBeVisible();
  const join = bob.locator('kp-join-household-form');
  await expect(join.getByLabel('Код запрошення')).toHaveValue(code);
  await join.getByLabel("Ваше ім'я").fill('Богдан');
  await join.getByRole('button', { name: 'Приєднатися' }).click();
  await expect(bob.getByRole('heading', { name: 'Привіт, Богдан!' })).toBeVisible();
  await expect(bob.locator('kp-envelope-card')).toHaveCount(7);

  // Ann adds a salary and distributes it with the starter template.
  await ann.getByRole('link', { name: 'Огляд' }).first().click();
  await ann.getByRole('button', { name: 'Додати дохід' }).click();
  const income = ann.getByRole('dialog');
  await income.getByLabel('Сума').fill('40 000');
  await income.getByLabel('Джерело').fill('Зарплата');
  await income.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(income).toBeHidden();
  await ann.getByRole('link', { name: 'Доходи', exact: true }).first().click();
  await ann.getByRole('link', { name: 'Зарплата', exact: true }).click();
  await expect(ann).toHaveURL(/\/incomes\/[0-9a-f-]{36}$/);
  await ann.locator('kp-distribute-form').getByRole('combobox').click();
  await ann.getByRole('option', { name: 'Зарплата', exact: true }).click();
  await expect(ann.getByText('Розподілено 40 000 ₴ з 40 000 ₴')).toBeVisible();
  await ann.getByRole('button', { name: 'Зберегти розподіл' }).click();
  await expect(ann.getByText('Дохід повністю розподілено')).toBeVisible();

  // Bob sees the money arrive without reloading: 25% of 40 000 for groceries.
  await expect(envelopeCard(bob, 'Продукти')).toContainText('10 000 ₴');

  // Bob spends from groceries; Ann's overview follows.
  await bob.getByRole('button', { name: 'Додати витрату' }).first().click();
  const expense = bob.getByRole('dialog');
  await expense.getByLabel('Сума, ₴').fill('1250,50');
  await expense.getByRole('combobox').click();
  await bob.getByRole('option', { name: 'Продукти' }).click();
  await expense.getByLabel('Нотатка').fill('Сільпо');
  await expense.getByRole('button', { name: 'Записати' }).click();
  await expect(bob.getByText('Записано: 1 250,50 ₴ — Продукти')).toBeVisible();

  await ann.getByRole('link', { name: 'Огляд' }).first().click();
  await expect(envelopeCard(ann, 'Продукти')).toContainText('8 749,50 ₴');
  await expect(ann.locator('kp-activity-list')).toContainText('Сільпо');
  await expect(ann.locator('kp-activity-list')).toContainText('додав(ла) Богдан');
});

test('a stranger cannot use an invite twice', async ({ browser }) => {
  const ann = await signUp(browser, 'Ann');
  await createHousehold(ann, 'Аня');
  await ann.goto('/settings');
  await ann.getByRole('button', { name: 'Створити запрошення' }).click();
  const code = (await ann.locator('.code').textContent())?.trim() ?? '';

  const bob = await signUp(browser, 'Bob', { path: `/join/${code}` });
  await bob.locator('kp-join-household-form').getByRole('button', { name: 'Приєднатися' }).click();
  await expect(bob.getByRole('heading', { name: /^Привіт/ })).toBeVisible();

  const eve = await signUp(browser, 'Eve', { path: `/join/${code}` });
  await eve.locator('kp-join-household-form').getByRole('button', { name: 'Приєднатися' }).click();
  await expect(eve.getByText('Запрошення недійсне')).toBeVisible();
});
