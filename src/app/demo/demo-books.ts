import type { Locale } from '@shared/i18n';
import { localDate, shiftMonth } from '@shared/lib';

export type Row = Record<string, unknown> & { id: string; created_at: string };
export type Tables = Record<string, Row[]>;

export const HOUSEHOLD_ID = 'demo-household';
export const USER_ID = 'demo-user';
const PARTNER_ID = 'demo-partner';

/** Months of history before the current one: tips compare a month with the three before it. */
const PAST_MONTHS = 3;

const TEXTS = {
  uk: {
    household: 'Наш дім',
    people: ['Оля', 'Максим'],
    envelopes: [
      'Продукти',
      'Комунальні',
      'Транспорт',
      'Розваги',
      "Здоров'я",
      'Подушка безпеки',
      'Відпустка',
    ],
    accounts: ['Спільна картка', 'Готівка', 'Накопичення'],
    incomes: ['Зарплата', 'Проєкт'],
    template: 'Зарплата',
    notes: [
      'Ринок',
      'Супермаркет',
      'Овочі й фрукти',
      'Електроенергія',
      'Газ і вода',
      'Заправка',
      'Проїзний',
      'Кіно',
      "Кав'ярня",
      'Аптека',
      'Пекарня',
    ],
    recurring: ['Інтернет', 'Паркінг', 'Спортзал'],
  },
  en: {
    household: 'Our home',
    people: ['Olha', 'Max'],
    envelopes: [
      'Groceries',
      'Utilities',
      'Transport',
      'Fun',
      'Health',
      'Safety cushion',
      'Vacation',
    ],
    accounts: ['Shared card', 'Cash', 'Savings'],
    incomes: ['Salary', 'Side project'],
    template: 'Salary',
    notes: [
      'Farmers market',
      'Supermarket',
      'Fruit and vegetables',
      'Electricity',
      'Gas and water',
      'Fuel',
      'Monthly pass',
      'Cinema',
      'Coffee shop',
      'Pharmacy',
      'Bakery',
    ],
    recurring: ['Internet', 'Parking', 'Gym'],
  },
} satisfies Record<Locale, unknown>;

/** Icon, hue, percent of every income, goal in minor units. */
const ENVELOPES: [string, number, number, number | null][] = [
  ['package', 140, 25, null],
  ['house', 220, 15, null],
  ['car', 260, 10, null],
  ['coffee', 320, 10, null],
  ['heart-pulse', 10, 5, null],
  ['shield', 190, 20, 15_000_000],
  ['rocket', 80, 15, 6_000_000],
];
const SPENDING_COUNT = 5;

/** Kind and last digits. All open empty, so the accounts and the envelopes hold the same sum. */
const ACCOUNTS: [string, string | null][] = [
  ['debit', '4821'],
  ['cash', null],
  ['deposit', null],
];

/** Day of the month and sum. */
const INCOMES: [number, number][] = [
  [1, 5_400_000],
  [12, 1_400_000],
];

/** Day of the month, envelope, note, sum. */
const EXPENSES: [number, number, number, number][] = [
  [1, 0, 0, 258_500],
  [2, 0, 2, 134_500],
  [4, 1, 3, 299_500],
  [6, 2, 5, 252_000],
  [8, 3, 7, 73_000],
  [9, 0, 1, 323_500],
  [10, 4, 9, 109_000],
  [11, 2, 6, 91_000],
  [12, 3, 8, 54_000],
  [14, 0, 0, 199_000],
  [16, 1, 4, 375_000],
  [18, 3, 8, 89_500],
  [19, 0, 1, 277_000],
  [20, 2, 5, 215_500],
  [21, 0, 10, 38_500],
  [24, 3, 7, 64_500],
  [26, 0, 1, 235_000],
];

/** Days from today, envelope, sum. */
const RECURRING: [number, number, number][] = [
  [0, 1, 35_000],
  [2, 2, 120_000],
  [11, 4, 90_000],
];

/** Moved from the card each month: day, account, sum. */
const TRANSFERS: [number, number, number][] = [
  [3, 1, 1_000_000],
  [13, 2, 2_000_000],
];

const CURRENCY = 'UAH';

/** Invented books of a family of two, ending today, so every page has something to show. */
export function demoBooks(locale: Locale, now = new Date()): Tables {
  const texts = TEXTS[locale];
  const today = localDate(now);
  const start = new Date(
    `${shiftMonth(today.slice(0, 7), -PAST_MONTHS)}-01T08:00:00`,
  ).toISOString();
  const common = { household_id: HOUSEHOLD_ID, created_at: start };
  const envelope = (index: number) => `demo-envelope-${index}`;
  const account = (index: number) => `demo-account-${index}`;
  const at = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString();

  const tables: Tables = {
    households: [{ ...common, id: HOUSEHOLD_ID, name: texts.household, base_currency: CURRENCY }],
    household_members: [USER_ID, PARTNER_ID].map((id, index) => ({
      ...common,
      id,
      user_id: id,
      display_name: texts.people[index],
      role: index === 0 ? 'owner' : 'member',
      joined_at: at(start.slice(0, 10), `08:0${index}`),
    })),
    envelopes: ENVELOPES.map(([icon, color, , target], sort) => ({
      ...common,
      id: envelope(sort),
      name: texts.envelopes[sort],
      kind: sort < SPENDING_COUNT ? 'spending' : 'saving',
      currency: CURRENCY,
      icon,
      color,
      target_amount: target,
      target_date: null,
      sort,
      archived_at: null,
    })),
    accounts: ACCOUNTS.map(([kind, last4], sort) => ({
      ...common,
      id: account(sort),
      name: texts.accounts[sort],
      kind,
      currency: CURRENCY,
      owner_id: null,
      last4,
      credit_limit: null,
      opening_balance: 0,
      sort,
      archived_at: null,
    })),
    distribution_templates: [{ ...common, id: 'demo-template', name: texts.template }],
    template_items: ENVELOPES.map(([, , percent], sort) => ({
      ...common,
      id: `demo-template-item-${sort}`,
      template_id: 'demo-template',
      envelope_id: envelope(sort),
      percent,
      fixed_amount: null,
      sort,
    })),
    recurring_payments: RECURRING.map(([days, target, amount], index) => {
      const due = localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
      return {
        ...common,
        id: `demo-recurring-${index}`,
        kind: 'expense',
        name: texts.recurring[index],
        amount,
        currency: CURRENCY,
        envelope_id: envelope(target),
        account_id: account(0),
        frequency: 'monthly',
        starts_on: due,
        next_due: due,
        archived_at: null,
      };
    }),
    incomes: [],
    allocations: [],
    expenses: [],
    account_transfers: [],
  };

  for (let back = PAST_MONTHS; back >= 0; back--) {
    const month = shiftMonth(today.slice(0, 7), -back);
    const dateOf = (day: number) => `${month}-${String(day).padStart(2, '0')}`;
    INCOMES.filter(([day]) => dateOf(day) <= today).forEach(([day, amount], index) => {
      tables['incomes'].push({
        ...common,
        id: `demo-income-${month}-${index}`,
        amount,
        currency: CURRENCY,
        received_on: dateOf(day),
        source: texts.incomes[index],
        account_id: account(0),
        note: null,
        created_by: index === 0 ? USER_ID : PARTNER_ID,
        created_at: at(dateOf(day), '09:00'),
      });
    });
    for (const [day, target, amount] of TRANSFERS.filter(([day]) => dateOf(day) <= today)) {
      tables['account_transfers'].push({
        ...common,
        id: `demo-transfer-${month}-${target}`,
        from_account_id: account(0),
        to_account_id: account(target),
        amount_from: amount,
        amount_to: amount,
        transferred_on: dateOf(day),
        note: null,
        created_by: USER_ID,
        created_at: at(dateOf(day), '12:00'),
      });
    }
    EXPENSES.filter(([day]) => dateOf(day) <= today).forEach(([day, target, note, sum], index) => {
      // Past months differ a little from this one, or the charts would be flat.
      const drift = back === 0 ? 1 : 1 + (((index * 7 + back * 3) % 5) - 2) * 0.05;
      tables['expenses'].push({
        ...common,
        id: `demo-expense-${month}-${index}`,
        envelope_id: envelope(target),
        amount: Math.round((sum * drift) / 500) * 500,
        spent_on: dateOf(day),
        account_id: account(index % 4 === 2 ? 1 : 0),
        note: texts.notes[note],
        created_by: index % 3 === 1 ? PARTNER_ID : USER_ID,
        created_at: at(dateOf(day), `1${index % 9}:20`),
      });
    });
  }

  // The latest income is only half distributed: the step the whole app is about is left to try.
  const latest = tables['incomes'].at(-1);
  for (const income of tables['incomes']) {
    ENVELOPES.forEach(([, , percent], index) => {
      if (income === latest && index >= SPENDING_COUNT - 1) return;
      const amount = ((income['amount'] as number) * percent) / 100;
      tables['allocations'].push({
        ...common,
        id: `${income.id}-${index}`,
        income_id: income.id,
        from_envelope_id: null,
        to_envelope_id: envelope(index),
        amount_from: amount,
        currency_from: CURRENCY,
        amount_to: amount,
        note: null,
        created_by: USER_ID,
        created_at: new Date(Date.parse(income.created_at) + 600_000).toISOString(),
      });
    });
  }
  return tables;
}
