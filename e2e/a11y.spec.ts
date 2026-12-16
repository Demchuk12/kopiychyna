import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createHousehold, signUp } from './helpers';

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
}

test('pages pass axe in both themes, on a phone too', async ({ browser }) => {
  const page = await signUp(browser, 'Ann', {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await expectAccessible(page);
  await createHousehold(page, 'Аня');
  for (const theme of ['dark', 'light']) {
    await page.evaluate((name) => localStorage.setItem('kp.theme', JSON.stringify(name)), theme);
    for (const path of ['/', '/entries', '/incomes', '/reports', '/settings']) {
      await page.goto(path);
      await expect(page.locator('main h1').first()).toBeVisible();
      await expectAccessible(page);
    }
  }
});
