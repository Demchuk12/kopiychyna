import { buildTips, type TipInput } from './tips';
import { RATES, envelope, expense, income } from './fixtures.spec-helpers';

const base = (overrides: Partial<TipInput>): TipInput => ({
  today: '2026-12-15',
  envelopes: [envelope('food'), envelope('cushion', { kind: 'saving' })],
  incomes: [],
  remaining: new Map(),
  expenses: [],
  baseCurrency: 'UAH',
  rates: RATES,
  ...overrides,
});
const kinds = (input: TipInput) => buildTips(input).map((tip) => tip.kind);

describe('buildTips', () => {
  it('suggests covering an overspent envelope from the fullest one', () => {
    const tips = buildTips(
      base({
        envelopes: [
          envelope('food', { balance: -500 }),
          envelope('fun', { balance: 300 }),
          envelope('car', { balance: 2000 }),
        ],
      }),
    );
    expect(tips[0]).toMatchObject({
      kind: 'overspent',
      envelopeId: 'food',
      deficit: 500,
      donorId: 'car',
    });
  });

  it('points out money left undistributed for days', () => {
    const input = base({
      incomes: [income('old', 1000, '2026-12-01'), income('new', 1000, '2026-12-14')],
      remaining: new Map([
        ['old', 1000],
        ['new', 1000],
      ]),
    });
    expect(buildTips(input).filter((t) => t.kind === 'unallocated')).toMatchObject([
      { incomeId: 'old', days: 14 },
    ]);
  });

  it('notices an envelope well past its usual month', () => {
    const expenses = [
      expense('food', 1000, '2026-09-10'),
      expense('food', 1000, '2026-10-10'),
      expense('food', 1000, '2026-11-10'),
      expense('food', 1400, '2026-12-05'),
    ];
    expect(buildTips(base({ expenses }))).toContainEqual(
      expect.objectContaining({ kind: 'spike', envelopeId: 'food', usual: 1000, spent: 1400 }),
    );
  });

  it('judges last month by what was left of its income', () => {
    const incomes = [income('nov', 10_000, '2026-11-01')];
    expect(kinds(base({ incomes, expenses: [expense('food', 9_500, '2026-11-20')] }))).toContain(
      'savingsLow',
    );
    expect(kinds(base({ incomes, expenses: [expense('food', 7_000, '2026-11-20')] }))).toContain(
      'savingsGood',
    );
  });

  it('measures the cushion in months of usual spending', () => {
    const expenses = [expense('food', 1000, '2026-10-10'), expense('food', 1000, '2026-11-10')];
    const envelopes = [envelope('food'), envelope('cushion', { kind: 'saving', balance: 1500 })];
    expect(buildTips(base({ envelopes, expenses }))).toContainEqual(
      expect.objectContaining({ kind: 'cushion', months: 1.5, target: 3000 }),
    );
  });

  it('asks for a saving envelope when there is none', () => {
    expect(kinds(base({ envelopes: [envelope('food')] }))).toContain('noSavings');
  });

  it('works out the monthly pace of a goal', () => {
    const envelopes = [
      envelope('trip', {
        kind: 'saving',
        balance: 10_000,
        targetAmount: 70_000,
        targetDate: '2027-06-01',
      }),
    ];
    expect(buildTips(base({ envelopes }))).toContainEqual(
      expect.objectContaining({ kind: 'goalPace', monthsLeft: 6, monthly: 10_000 }),
    );
  });

  it('puts warnings first', () => {
    const envelopes = [
      envelope('food', { balance: -1 }),
      envelope('trip', { kind: 'saving', balance: 5, targetAmount: 5 }),
    ];
    expect(kinds(base({ envelopes }))).toEqual(['overspent', 'goalReached']);
  });
});
