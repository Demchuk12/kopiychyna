import { monthPeriod } from '@shared/lib';
import type { Allocation } from '../model/ledger.types';
import { RATES, envelope, expense, income } from './fixtures.spec-helpers';
import { figuresByEnvelope, periodPlan } from './plan';

function allocation(
  incomeId: string | null,
  to: string,
  amount: number,
  currency = 'UAH',
  from: string | null = null,
): Allocation {
  return {
    id: `${incomeId ?? from}-${to}-${amount}`,
    incomeId,
    fromEnvelopeId: from,
    toEnvelopeId: to,
    amountFrom: amount,
    currencyFrom: currency,
    amountTo: amount,
    note: null,
    createdBy: null,
    createdAt: '2026-11-02T10:00:00Z',
  };
}

describe('periodPlan', () => {
  const envelopes = [
    envelope('food'),
    envelope('fun'),
    envelope('cushion', { kind: 'saving' }),
    envelope('taxi'),
  ];
  const incomes = [
    income('salary', 10_000, '2026-11-01'),
    income('bonus', 50, '2026-11-20', 'USD'),
    income('october', 9_999, '2026-10-01'),
  ];
  const allocations = [
    allocation('salary', 'food', 4_000),
    allocation('salary', 'cushion', 3_000),
    allocation('bonus', 'fun', 25, 'USD'),
    // Another month's income and a transfer are not this month's plan.
    allocation('october', 'food', 9_999),
    allocation(null, 'fun', 500, 'UAH', 'food'),
  ];
  const expenses = [
    expense('food', 3_000, '2026-11-05'),
    expense('food', 1_400, '2026-11-25'),
    expense('fun', 250, '2026-11-10'),
    expense('taxi', 300, '2026-11-11'),
    expense('food', 77, '2026-10-31'),
  ];

  const plan = periodPlan(
    monthPeriod('2026-11'),
    incomes,
    allocations,
    expenses,
    envelopes,
    'UAH',
    RATES,
  );

  it('takes the plan from how the month’s incomes were distributed, in the base currency', () => {
    expect(plan.income).toBe(12_000);
    expect(plan.planned).toBe(8_000);
    expect(plan.spent).toBe(4_950);
  });

  it('puts plan and fact side by side, with each envelope’s share of the plan', () => {
    expect(plan.rows.map((r) => [r.envelope.id, r.planned, r.spent, r.plannedShare])).toEqual([
      ['food', 4_000, 4_400, 0.5],
      ['cushion', 3_000, 0, 0.375],
      ['fun', 1_000, 250, 0.125],
      ['taxi', 0, 300, 0],
    ]);
  });

  it('measures each envelope against its own plan; spending outside the plan has none', () => {
    expect(plan.rows.map((r) => r.used)).toEqual([1.1, 0, 0.25, null]);
  });

  it('is empty for a month without income or spending', () => {
    expect(
      periodPlan(monthPeriod('2026-09'), incomes, allocations, expenses, envelopes, 'UAH', RATES),
    ).toEqual({
      income: 0,
      planned: 0,
      spent: 0,
      rows: [],
    });
  });
});

describe('figuresByEnvelope', () => {
  it('counts what the month gave and took, in the envelope’s own currency', () => {
    const given = { ...allocation('salary', 'dollars', 4_000), amountTo: 100 };
    const figures = figuresByEnvelope(
      monthPeriod('2026-11'),
      [income('salary', 10_000, '2026-11-01'), income('october', 9_999, '2026-10-01')],
      [given, allocation('october', 'dollars', 700), allocation(null, 'dollars', 50, 'USD', 'x')],
      [expense('dollars', 30, '2026-11-05'), expense('dollars', 9, '2026-10-31')],
    );
    expect([...figures]).toEqual([['dollars', { planned: 100, spent: 30 }]]);
  });
});
