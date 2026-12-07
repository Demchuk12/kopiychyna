import type { Allocation, Expense, Income } from '../model/ledger.types';

/** One line of history, as an envelope or the household sees it. */
export type ActivityEntry =
  | { kind: 'income'; id: string; date: string; createdAt: string; income: Income }
  | { kind: 'expense'; id: string; date: string; createdAt: string; expense: Expense }
  | { kind: 'allocation'; id: string; date: string; createdAt: string; allocation: Allocation };

const newestFirst = (a: ActivityEntry, b: ActivityEntry) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

const ofExpense = (expense: Expense): ActivityEntry => ({
  kind: 'expense',
  id: expense.id,
  date: expense.spentOn,
  createdAt: expense.createdAt,
  expense,
});

const ofAllocation = (allocation: Allocation): ActivityEntry => ({
  kind: 'allocation',
  id: allocation.id,
  date: allocation.createdAt.slice(0, 10),
  createdAt: allocation.createdAt,
  allocation,
});

/** Money into and out of one envelope, newest first. */
export function envelopeHistory(
  envelopeId: string,
  allocations: readonly Allocation[],
  expenses: readonly Expense[],
): ActivityEntry[] {
  return [
    ...expenses.filter((e) => e.envelopeId === envelopeId).map(ofExpense),
    ...allocations
      .filter((a) => a.toEnvelopeId === envelopeId || a.fromEnvelopeId === envelopeId)
      .map(ofAllocation),
  ].sort(newestFirst);
}

/**
 * The household's recent incomes, expenses and transfers, newest first. Distributions are left
 * out: they repeat their income line by line.
 */
export function recentActivity(
  incomes: readonly Income[],
  allocations: readonly Allocation[],
  expenses: readonly Expense[],
  limit: number,
): ActivityEntry[] {
  return [
    ...incomes.map((income): ActivityEntry => ({
      kind: 'income',
      id: income.id,
      date: income.receivedOn,
      createdAt: income.createdAt,
      income,
    })),
    ...expenses.map(ofExpense),
    ...allocations.filter((a) => a.fromEnvelopeId !== null).map(ofAllocation),
  ]
    .sort(newestFirst)
    .slice(0, limit);
}
