import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';

/** Fixed official rates, so that tests never depend on the NBU's site or today's rate. */
const NBU_RATES = [
  { r030: 840, txt: 'Долар США', rate: 40, cc: 'USD', exchangedate: '01.12.2026' },
  { r030: 978, txt: 'Євро', rate: 45, cc: 'EUR', exchangedate: '01.12.2026' },
];

/** A new person in a fresh browser, signed in through the development password form. */
export async function signUp(
  browser: Browser,
  name: string,
  options: BrowserContextOptions & { path?: string } = {},
): Promise<Page> {
  const { path = '/', ...contextOptions } = options;
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  await page.route('**/NBUStatService/**', (route) => route.fulfill({ json: NBU_RATES }));
  await page.goto(path);
  await expect(page).toHaveURL(/\/login/);
  const email = `${name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`;
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill('password123');
  await page.getByRole('button', { name: 'Увійти', exact: true }).click();
  return page;
}

/** Creates a household with the starter envelopes and the salary template. */
export async function createHousehold(page: Page, displayName: string): Promise<void> {
  await expect(page).toHaveURL(/\/welcome/);
  const create = page.locator('kp-create-household-form');
  await create.getByLabel("Ваше ім'я").fill(displayName);
  await create.getByRole('button', { name: 'Створити' }).click();
  await expect(page.getByRole('heading', { name: `Привіт, ${displayName}!` })).toBeVisible();
}

/** The balance shown on an envelope's card on the overview. */
export function envelopeCard(page: Page, name: string) {
  return page
    .locator('kp-envelope-card')
    .filter({ has: page.getByRole('link', { name, exact: true }) });
}
