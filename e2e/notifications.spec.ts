import { expect, test } from '@playwright/test';
import { createHousehold, signUp } from './helpers';

// The development server runs without the service worker, so pushes cannot be turned on here;
// sending is covered by the database tests and checked on a phone.
test('settings explain when this device cannot get notifications', async ({ browser }) => {
  const page = await signUp(browser, 'Push');
  await createHousehold(page, 'Аня');
  await page.getByRole('link', { name: 'Налаштування' }).first().click();
  await expect(page.locator('kp-notification-settings')).toContainText('Тут сповіщення недоступні');
  await page.getByRole('button', { name: 'Вийти з акаунта' }).click();
  await expect(page).toHaveURL(/\/login/);
});
