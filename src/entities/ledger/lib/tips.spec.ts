import { buildTips, overspentEnvelopes, type TipInput } from './tips';
import { RATES, envelope, expense, income } from './fixtures.spec-helpers';

const base = (overrides: Partial<TipInput>): TipInput => ({
  today: '2026-12-15',
  envelopes: [envelope('food'), envelope('cushion', { kind: 'saving' })],
  incomes: [],
  expenses: [],
  baseCurrency: 'UAH',
  rates: RATES,
  ...overrides,
});
const kinds = (input: TipInput) => buildTips(input).map((tip) => tip.kind);

describe('overspentEnvelopes', () => {
  it('suggests covering an envelope in the red from the fullest one', () => {
    const envelopes = [
      envelope('food', { balance: -500 }),
      envelope('fun', { balance: 300 }),
      envelope('car', { balance: 2000 }),
    ];
    expect(overspentEnvelopes(envelopes)).toEqual([
      { envelopeId: 'food', deficit: 500, currency: 'UAH', donorId: 'car' },
    ]);
  });

  it('names no donor when none can cover it: too little, another currency, savings', () => {
    const envelopes = [
      envelope('food', { balance: -500 }),
      envelope('fun', { balance: 300 }),
      envelope('trip', { balance: 2000, currency: 'USD' }),
      envelope('cushion', { balance: 9000, kind: 'saving' }),
    ];
    expect(overspentEnvelopes(envelopes)).toMatchObject([{ envelopeId: 'food', donorId: null }]);
  });

  it('leaves archived envelopes alone', () => {
    expect(overspentEnvelopes([envelope('old', { balance: -1, archived: true })])).toEqual([]);
  });
});

describe('buildTips', () => {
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

  it('says nothing of the usual month for an envelope already in the red', () => {
    const expenses = ['2026-10-10', '2026-11-10', '2026-12-05'].map((day, i) =>
      expense('food', 1000 + i * 500, day),
    );
    const tips = kinds(base({ envelopes: [envelope('food', { balance: -1 })], expenses }));
    expect(tips).not.toContain('spike');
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
      envelope('food'),
      envelope('trip', { kind: 'saving', balance: 5_000, targetAmount: 5_000 }),
    ];
    const expenses = [
      expense('food', 1000, '2026-10-10'),
      expense('food', 1000, '2026-11-10'),
      expense('food', 1400, '2026-12-05'),
    ];
    expect(kinds(base({ envelopes, expenses }))).toEqual(['spike', 'goalReached']);
  });
});
