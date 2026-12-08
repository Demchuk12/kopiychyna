import { convert, inPeriod, monthOf, type Period, type RateTable } from '@shared/lib';
import type { Envelope, Expense, Income } from '../model/ledger.types';

/** Spending expenses only: money put aside and later spent from savings is not overspending. */
function spendingOf(expenses: readonly Expense[], envelopes: readonly Envelope[]): Expense[] {
  const spending = new Set(envelopes.filter((e) => e.kind === 'spending').map((e) => e.id));
  return expenses.filter((expense) => spending.has(expense.envelopeId));
}

const currencyOf = (envelopes: readonly Envelope[]) =>
  new Map(envelopes.map((envelope) => [envelope.id, envelope.currency]));

export interface MonthTotals {
  months: string[];
  /** Base-currency minor units per month. */
  income: number[];
  spending: number[];
}

/** Income and spending per month, converted into the base currency at the given rates. */
export function monthlyTotals(
  months: readonly string[],
  incomes: readonly Income[],
  expenses: readonly Expense[],
  envelopes: readonly Envelope[],
  base: string,
  rates: RateTable,
): MonthTotals {
  const index = new Map(months.map((month, i) => [month, i]));
  const income = months.map(() => 0);
  const spending = months.map(() => 0);
  for (const item of incomes) {
    const i = index.get(monthOf(item.receivedOn));
    if (i !== undefined) income[i] += convert(item.amount, item.currency, base, rates) ?? 0;
  }
  const currencies = currencyOf(envelopes);
  for (const item of spendingOf(expenses, envelopes)) {
    const i = index.get(monthOf(item.spentOn));
    const currency = currencies.get(item.envelopeId);
    if (i !== undefined && currency)
      spending[i] += convert(item.amount, currency, base, rates) ?? 0;
  }
  return { months: [...months], income, spending };
}

export interface EnvelopeSpending {
  envelope: Envelope;
  /** Base-currency minor units. */
  amount: number;
}

/** Income and spending over a period, in the base currency; savings are not spending. */
export function periodTotals(
  period: Period,
  incomes: readonly Income[],
  expenses: readonly Expense[],
  envelopes: readonly Envelope[],
  base: string,
  rates: RateTable,
): { income: number; spending: number } {
  let income = 0;
  for (const item of incomes) {
    if (inPeriod(item.receivedOn, period)) {
      income += convert(item.amount, item.currency, base, rates) ?? 0;
    }
  }
  const currencies = currencyOf(envelopes);
  let spending = 0;
  for (const item of spendingOf(expenses, envelopes)) {
    const currency = currencies.get(item.envelopeId);
    if (currency && inPeriod(item.spentOn, period)) {
      spending += convert(item.amount, currency, base, rates) ?? 0;
    }
  }
  return { income, spending };
}

/** What each envelope spent in a period, largest first; envelopes that spent nothing are left out. */
export function spendingByEnvelope(
  period: Period,
  expenses: readonly Expense[],
  envelopes: readonly Envelope[],
  base: string,
  rates: RateTable,
): EnvelopeSpending[] {
  const sums = new Map<string, number>();
  for (const expense of expenses) {
    if (inPeriod(expense.spentOn, period)) {
      sums.set(expense.envelopeId, (sums.get(expense.envelopeId) ?? 0) + expense.amount);
    }
  }
  return envelopes
    .filter((envelope) => sums.has(envelope.id))
    .map((envelope) => ({
      envelope,
      amount: convert(sums.get(envelope.id) ?? 0, envelope.currency, base, rates) ?? 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface SourceIncome {
  /** The source as first written, e.g. "Зарплата". */
  source: string;
  /** Base-currency minor units. */
  amount: number;
}

/**
 * What each source brought in a period, largest first. Sources are matched without regard to case
 * or surrounding spaces, so "Зарплата" and "зарплата " are one.
 */
export function incomeBySource(
  period: Period,
  incomes: readonly Income[],
  base: string,
  rates: RateTable,
): SourceIncome[] {
  const sums = new Map<string, SourceIncome>();
  for (const item of incomes) {
    if (!inPeriod(item.receivedOn, period)) continue;
    const label = item.source.trim();
    const key = label.toLocaleLowerCase();
    const entry = sums.get(key) ?? { source: label, amount: 0 };
    entry.amount += convert(item.amount, item.currency, base, rates) ?? 0;
    sums.set(key, entry);
  }
  return [...sums.values()].sort((a, b) => b.amount - a.amount);
}

/** Share of a month's income that was not spent, or null without income. */
export function savingsRate(totals: { income: number; spending: number }): number | null {
  return totals.income > 0 ? (totals.income - totals.spending) / totals.income : null;
}
