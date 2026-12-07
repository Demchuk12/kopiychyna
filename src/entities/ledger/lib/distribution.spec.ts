import { planDistribution, percentTotal } from './distribution';
import { RATES, envelope } from './fixtures.spec-helpers';

describe('planDistribution', () => {
  const envelopes = [
    envelope('rent'),
    envelope('food'),
    envelope('dollars', { kind: 'saving', currency: 'USD' }),
    envelope('old', { archived: true }),
  ];
  const plan = (
    amount: number,
    items: { envelopeId: string; percent?: number; fixedAmount?: number }[],
    currency = 'UAH',
  ) =>
    planDistribution({
      amount,
      currency,
      template: {
        id: 't',
        name: 'T',
        items: items.map((i) => ({
          envelopeId: i.envelopeId,
          percent: i.percent ?? null,
          fixedAmount: i.fixedAmount ?? null,
        })),
      },
      envelopes,
      baseCurrency: 'UAH',
      rates: RATES,
    });

  it('pays fixed sums first, then shares of what is left', () => {
    expect(
      plan(5_000_000, [
        { envelopeId: 'food', percent: 50 },
        { envelopeId: 'rent', fixedAmount: 1_000_000 },
      ]),
    ).toEqual([
      { envelopeId: 'food', amountFrom: 2_000_000, amountTo: 2_000_000 },
      { envelopeId: 'rent', amountFrom: 1_000_000, amountTo: 1_000_000 },
    ]);
  });

  it('never gives more than there is', () => {
    const lines = plan(100_000, [
      { envelopeId: 'rent', fixedAmount: 80_000 },
      { envelopeId: 'food', fixedAmount: 80_000 },
    ]);
    expect(lines.map((l) => l.amountFrom)).toEqual([80_000, 20_000]);
  });

  it('converts into the envelope currency', () => {
    expect(plan(400_000, [{ envelopeId: 'dollars', percent: 100 }])).toEqual([
      { envelopeId: 'dollars', amountFrom: 400_000, amountTo: 10_000 },
    ]);
  });

  it('reads fixed sums in the base currency for a foreign income', () => {
    expect(plan(100_000, [{ envelopeId: 'rent', fixedAmount: 400_000 }], 'USD')).toEqual([
      { envelopeId: 'rent', amountFrom: 10_000, amountTo: 400_000 },
    ]);
  });

  it('skips archived envelopes', () => {
    expect(plan(100, [{ envelopeId: 'old', percent: 100 }])).toEqual([]);
  });

  it('adds up shares', () => {
    expect(
      percentTotal({
        items: [
          { envelopeId: 'a', percent: 60, fixedAmount: null },
          { envelopeId: 'b', percent: 45.5, fixedAmount: null },
        ],
      }),
    ).toBe(105.5);
  });
});
