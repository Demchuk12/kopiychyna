import type { Allocation } from '../model/ledger.types';
import { householdActivity, searchActivity } from './activity';
import { envelope, expense, income } from './fixtures.spec-helpers';

const transfer: Allocation = {
  id: 'transfer',
  incomeId: null,
  fromEnvelopeId: 'food',
  toEnvelopeId: 'fun',
  amountFrom: 5_000,
  currencyFrom: 'UAH',
  amountTo: 5_000,
  note: null,
  createdBy: null,
  createdAt: '2026-12-03T10:00:00Z',
};
const envelopes = [
  { ...envelope('food'), name: 'Продукти' },
  { ...envelope('fun'), name: 'Кафе' },
];
const entries = householdActivity(
  [income('salary', 4_000_000, '2026-12-01')],
  [transfer, { ...transfer, id: 'split', incomeId: 'salary', fromEnvelopeId: null }],
  [
    { ...expense('food', 125_050, '2026-12-05'), note: 'Сільпо' },
    expense('fun', 30_000, '2026-12-02'),
  ],
);
const found = (query: string) =>
  searchActivity(entries, query, envelopes).map((e) => [e.kind, e.date]);

describe('household activity', () => {
  it('lists incomes, expenses and transfers, newest first, without distributions', () => {
    expect(entries.map((e) => e.kind)).toEqual(['expense', 'allocation', 'expense', 'income']);
  });

  it('finds by envelope, note and sum, in any case', () => {
    expect(found('сільпо')).toEqual([['expense', '2026-12-05']]);
    expect(found('КАФЕ')).toEqual([
      ['allocation', '2026-12-03'],
      ['expense', '2026-12-02'],
    ]);
    expect(found('1250,5')).toEqual([['expense', '2026-12-05']]);
  });

  it('needs every word, and an empty query keeps everything', () => {
    expect(found('продукти сільпо')).toHaveLength(1);
    expect(found('кафе сільпо')).toEqual([]);
    expect(found('  ')).toHaveLength(entries.length);
  });
});
