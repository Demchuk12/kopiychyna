import {
  convert,
  daysBetween,
  monthOf,
  monthsBetween,
  shiftMonth,
  type RateTable,
} from '@shared/lib';
import type { EnvelopeWithBalance, Expense, Income } from '../model/ledger.types';
import { monthlyTotals, savingsRate } from './reports';

/** Below this share of income saved, a month is worth a word; from the second, it is praised. */
export const SAVINGS_LOW = 0.1;
export const SAVINGS_GOOD = 0.2;
/** An emergency cushion should cover this many months of spending. */
export const CUSHION_MONTHS = 3;
/** Money waiting longer than this to be distributed is pointed out. */
export const UNALLOCATED_DAYS = 3;
/** This month's spending in an envelope this much above its usual is pointed out. */
export const SPIKE_RATIO = 1.3;
/** Months of history that make an envelope's "usual". */
const USUAL_MONTHS = 3;

export type TipTone = 'warning' | 'info' | 'success';

export type Tip =
  | {
      kind: 'overspent';
      tone: 'warning';
      envelopeId: string;
      deficit: number;
      currency: string;
      donorId: string | null;
    }
  | {
      kind: 'unallocated';
      tone: 'warning';
      incomeId: string;
      amount: number;
      currency: string;
      days: number;
    }
  | {
      kind: 'spike';
      tone: 'warning';
      envelopeId: string;
      spent: number;
      usual: number;
      currency: string;
    }
  | { kind: 'savingsLow'; tone: 'warning'; month: string; rate: number }
  | { kind: 'savingsGood'; tone: 'success'; month: string; rate: number }
  | { kind: 'cushion'; tone: 'info'; months: number; target: number; currency: string }
  | {
      kind: 'goalPace';
      tone: 'info';
      envelopeId: string;
      monthly: number;
      currency: string;
      monthsLeft: number;
    }
  | { kind: 'goalReached'; tone: 'success'; envelopeId: string }
  | { kind: 'noSavings'; tone: 'info' };

export interface TipInput {
  today: string;
  envelopes: readonly EnvelopeWithBalance[];
  incomes: readonly Income[];
  remaining: ReadonlyMap<string, number>;
  expenses: readonly Expense[];
  baseCurrency: string;
  rates: RateTable;
}

const TONE_ORDER: Record<TipTone, number> = { warning: 0, info: 1, success: 2 };

/**
 * Plain rules over the books, most urgent first. Every tip carries numbers, never text: the
 * interface words it in the reader's language.
 */
export function buildTips(input: TipInput): Tip[] {
  const { today, envelopes, incomes, remaining, expenses, baseCurrency: base, rates } = input;
  const active = envelopes.filter((e) => !e.archived);
  const spending = active.filter((e) => e.kind === 'spending');
  const saving = active.filter((e) => e.kind === 'saving');
  const thisMonth = monthOf(today);
  const tips: Tip[] = [];

  // An envelope in the red, and the fullest one in its currency that could cover it.
  for (const envelope of spending) {
    if (envelope.balance >= 0) continue;
    const deficit = -envelope.balance;
    const donor = spending
      .filter(
        (e) => e.id !== envelope.id && e.currency === envelope.currency && e.balance >= deficit,
      )
      .sort((a, b) => b.balance - a.balance)[0];
    tips.push({
      kind: 'overspent',
      tone: 'warning',
      envelopeId: envelope.id,
      deficit,
      currency: envelope.currency,
      donorId: donor?.id ?? null,
    });
  }

  // Money that came in days ago and still has no job.
  for (const income of incomes) {
    const left = remaining.get(income.id) ?? 0;
    const days = daysBetween(income.receivedOn, today);
    if (left > 0 && days > UNALLOCATED_DAYS) {
      tips.push({
        kind: 'unallocated',
        tone: 'warning',
        incomeId: income.id,
        amount: left,
        currency: income.currency,
        days,
      });
    }
  }

  // An envelope already well past its usual month, before the month is even over.
  const previous = Array.from({ length: USUAL_MONTHS }, (_, i) => shiftMonth(thisMonth, -(i + 1)));
  for (const envelope of spending) {
    const byMonth = new Map<string, number>();
    for (const expense of expenses) {
      if (expense.envelopeId !== envelope.id) continue;
      const month = monthOf(expense.spentOn);
      byMonth.set(month, (byMonth.get(month) ?? 0) + expense.amount);
    }
    const history = previous.map((month) => byMonth.get(month)).filter((v) => v !== undefined);
    if (history.length < 2) continue;
    const usual = Math.round(history.reduce((a, b) => a + b, 0) / history.length);
    const spent = byMonth.get(thisMonth) ?? 0;
    if (usual > 0 && spent >= usual * SPIKE_RATIO) {
      tips.push({
        kind: 'spike',
        tone: 'warning',
        envelopeId: envelope.id,
        spent,
        usual,
        currency: envelope.currency,
      });
    }
  }

  // Last full month's savings rate.
  const lastMonth = shiftMonth(thisMonth, -1);
  const totals = monthlyTotals([lastMonth], incomes, expenses, envelopes, base, rates);
  const rate = savingsRate({ income: totals.income[0], spending: totals.spending[0] });
  if (rate !== null && rate < SAVINGS_LOW) {
    tips.push({ kind: 'savingsLow', tone: 'warning', month: lastMonth, rate });
  } else if (rate !== null && rate >= SAVINGS_GOOD) {
    tips.push({ kind: 'savingsGood', tone: 'success', month: lastMonth, rate });
  }

  // Savings against usual spending: the emergency cushion.
  if (saving.length === 0) {
    tips.push({ kind: 'noSavings', tone: 'info' });
  } else {
    const usualSpending = monthlyTotals(
      previous,
      incomes,
      expenses,
      envelopes,
      base,
      rates,
    ).spending;
    const months = usualSpending.filter((v) => v > 0);
    if (months.length > 0) {
      const average = months.reduce((a, b) => a + b, 0) / months.length;
      const saved = saving.reduce(
        (sum, e) => sum + Math.max(0, convert(e.balance, e.currency, base, rates) ?? 0),
        0,
      );
      const covered = saved / average;
      if (covered < CUSHION_MONTHS) {
        tips.push({
          kind: 'cushion',
          tone: 'info',
          months: Math.floor(covered * 10) / 10,
          target: Math.round(average * CUSHION_MONTHS),
          currency: base,
        });
      }
    }
  }

  // Saving goals: reached, or how much a month it takes to reach them in time.
  for (const envelope of saving) {
    if (!envelope.targetAmount) continue;
    if (envelope.balance >= envelope.targetAmount) {
      tips.push({ kind: 'goalReached', tone: 'success', envelopeId: envelope.id });
      continue;
    }
    if (!envelope.targetDate || envelope.targetDate < today) continue;
    const monthsLeft = Math.max(1, monthsBetween(thisMonth, monthOf(envelope.targetDate)));
    tips.push({
      kind: 'goalPace',
      tone: 'info',
      envelopeId: envelope.id,
      monthly: Math.ceil((envelope.targetAmount - envelope.balance) / monthsLeft),
      currency: envelope.currency,
      monthsLeft,
    });
  }

  return tips.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
}
