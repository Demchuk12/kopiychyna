import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createHousehold, envelopeCard, signUp } from './helpers';

// The Edge Function talks to Gemini; here it is replaced by canned replies, so the test checks
// the app's side: the proposal card, saving only after "Confirm", and the error state.
test('the assistant proposes an expense and saves it only when confirmed', async ({ browser }) => {
  const page = await signUp(browser, 'Assistant');
  await createHousehold(page, 'Аня');

  const href = await envelopeCard(page, 'Продукти').getByRole('link').getAttribute('href');
  const envelopeId = href!.split('/').pop()!;

  let calls = 0;
  await page.route('**/functions/v1/assistant', async (route) => {
    calls += 1;
    if (calls === 2) {
      await route.fulfill({ status: 503, json: { code: 'assistant_busy' } });
      return;
    }
    await route.fulfill({
      json: {
        added: [{ role: 'model', parts: [{ text: 'Пропоную витрату 80 ₴ на каву.' }] }],
        proposals: [
          {
            id: crypto.randomUUID(),
            kind: 'expense',
            envelopeId,
            envelope: 'Продукти',
            accountId: null,
            account: null,
            amount: 8000,
            currency: 'UAH',
            date: new Date().toISOString().slice(0, 10),
            note: 'кава',
          },
        ],
      },
    });
  });

  await page.getByRole('link', { name: 'Помічник' }).first().click();
  const message = page.getByRole('textbox', { name: 'Повідомлення помічнику' });
  await message.fill('Кава 80 грн');
  await page.keyboard.press('Enter');

  const card = page.locator('kp-assistant-proposal');
  await expect(card).toContainText('80 ₴');
  await expect(page.getByText('Пропоную витрату 80 ₴ на каву.')).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).include('main').analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);

  await card.getByRole('button', { name: 'Підтвердити' }).click();
  await expect(card).toContainText('Записано');

  await message.fill('ще одну');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Gemini зараз перевантажений');

  await page.getByRole('link', { name: 'Огляд' }).first().click();
  await expect(envelopeCard(page, 'Продукти')).toContainText('−80');
});
