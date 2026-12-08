import { monthPeriod } from '@shared/lib';
import { incomeBySource, monthlyTotals, periodTotals, spendingByEnvelope } from './reports';
import { RATES, envelope, expense, income } from './fixtures.spec-helpers';

describe('reports', () => {
  const envelopes = [
    envelope('food'),
    envelope('trip', { currency: 'USD' }),
    envelope('cushion', { kind: 'saving' }),
  ];
  const expenses = [
    expense('food', 1000, '2026-11-03'),
    expense('trip', 100, '2026-11-04'),
    expense('cushion', 5000, '2026-11-05'),
    expense('food', 7, '2026-10-30'),
  ];

  it('totals months in the base currency, leaving savings out of spending', () => {
    const totals = monthlyTotals(
      ['2026-10', '2026-11'],
      [income('a', 100, '2026-11-01', 'USD')],
      expenses,
      envelopes,
      'UAH',
      RATES,
    );
    expect(totals).toEqual({
      months: ['2026-10', '2026-11'],
      income: [0, 4000],
      spending: [7, 5000],
    });
  });

  it('totals any span of days, savings left out', () => {
    expect(
      periodTotals(
        { from: '2026-10-30', to: '2026-11-04' },
        [income('a', 100, '2026-11-01', 'USD'), income('b', 9, '2026-11-05')],
        expenses,
        envelopes,
        'UAH',
        RATES,
      ),
    ).toEqual({ income: 4000, spending: 5007 });
  });

  it('ranks envelopes by what they spent', () => {
    expect(
      spendingByEnvelope(monthPeriod('2026-11'), expenses, envelopes, 'UAH', RATES).map((s) => [
        s.envelope.id,
        s.amount,
      ]),
    ).toEqual([
      ['cushion', 5000],
      ['trip', 4000],
      ['food', 1000],
    ]);
  });

  it('sums a month of income by source in the base currency, largest first', () => {
    const items = [
      { ...income('a', 3000000, '2026-11-05'), source: 'Зарплата' },
      { ...income('b', 1500000, '2026-11-20'), source: ' зарплата ' },
      { ...income('c', 50000, '2026-11-10', 'USD'), source: 'Фриланс' },
      { ...income('d', 900000, '2026-10-30'), source: 'Зарплата' },
    ];
    expect(incomeBySource(monthPeriod('2026-11'), items, 'UAH', RATES)).toEqual([
      { source: 'Зарплата', amount: 4500000 },
      { source: 'Фриланс', amount: 2000000 },
    ]);
  });
});
