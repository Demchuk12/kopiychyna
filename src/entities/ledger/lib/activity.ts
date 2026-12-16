import type { Allocation, Envelope, Expense, Income } from '../model/ledger.types';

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
 * The household's incomes, expenses and transfers, newest first. Distributions are left
 * out: they repeat their income line by line.
 */
export function householdActivity(
  incomes: readonly Income[],
  allocations: readonly Allocation[],
  expenses: readonly Expense[],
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
  ].sort(newestFirst);
}

/**
 * Entries whose envelope, source, note or sum contains every word of the query. A sum is matched
 * without spaces, with a comma or a dot: "1250,5".
 */
export function searchActivity(
  entries: readonly ActivityEntry[],
  query: string,
  envelopes: readonly Envelope[],
): ActivityEntry[] {
  const words = query.toLocaleLowerCase().replaceAll(',', '.').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...entries];
  const names = new Map(envelopes.map((e) => [e.id, e.name]));
  const nameOf = (id: string | null) => (id && names.get(id)) ?? '';
  const textOf = (entry: ActivityEntry): string => {
    const parts =
      entry.kind === 'income'
        ? [entry.income.source, entry.income.note, entry.income.amount / 100]
        : entry.kind === 'expense'
          ? [nameOf(entry.expense.envelopeId), entry.expense.note, entry.expense.amount / 100]
          : [
              nameOf(entry.allocation.fromEnvelopeId),
              nameOf(entry.allocation.toEnvelopeId),
              entry.allocation.note,
              entry.allocation.amountTo / 100,
            ];
    return parts.join('\n').toLocaleLowerCase().replaceAll(',', '.');
  };
  return entries.filter((entry) => {
    const text = textOf(entry);
    return words.every((word) => text.includes(word));
  });
}
