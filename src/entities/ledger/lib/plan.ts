import { convert, inPeriod, type Period, type RateTable } from '@shared/lib';
import type { Allocation, Envelope, Expense, Income } from '../model/ledger.types';

export interface PlanRow {
  envelope: Envelope;
  /** What the period's incomes gave the envelope, base-currency minor units. */
  planned: number;
  /** What the envelope spent in the period, base-currency minor units. */
  spent: number;
  /** Share of the whole plan given to this envelope, 0..1; 0 when outside the plan. */
  plannedShare: number;
  /** What was spent, as a share of the whole plan, so it reads beside `plannedShare`. */
  spentShare: number;
  /** Spent as a share of this envelope's plan; null when nothing was planned for it. */
  used: number | null;
}

export interface PeriodPlan {
  /** The period's income, base-currency minor units. */
  income: number;
  /** How much of it was distributed into envelopes. */
  planned: number;
  /** Everything spent from envelopes in the period, planned or not. */
  spent: number;
  /** Envelopes with a plan, largest first, then those that spent outside it. */
  rows: PlanRow[];
}

/**
 * A period's plan and what came of it. The plan is how the incomes received in the period were
 * distributed into envelopes; the fact is what each envelope spent in the period. Transfers
 * between envelopes are not part of the plan. Amounts are converted into the base currency.
 */
export function periodPlan(
  period: Period,
  incomes: readonly Income[],
  allocations: readonly Allocation[],
  expenses: readonly Expense[],
  envelopes: readonly Envelope[],
  base: string,
  rates: RateTable,
): PeriodPlan {
  const ofMonth = new Set<string>();
  let income = 0;
  for (const item of incomes) {
    if (!inPeriod(item.receivedOn, period)) continue;
    ofMonth.add(item.id);
    income += convert(item.amount, item.currency, base, rates) ?? 0;
  }

  const planned = new Map<string, number>();
  for (const a of allocations) {
    if (!a.incomeId || !ofMonth.has(a.incomeId)) continue;
    const amount = convert(a.amountFrom, a.currencyFrom, base, rates) ?? 0;
    planned.set(a.toEnvelopeId, (planned.get(a.toEnvelopeId) ?? 0) + amount);
  }

  const currency = new Map(envelopes.map((e) => [e.id, e.currency]));
  const spent = new Map<string, number>();
  for (const x of expenses) {
    const from = currency.get(x.envelopeId);
    if (!from || !inPeriod(x.spentOn, period)) continue;
    spent.set(
      x.envelopeId,
      (spent.get(x.envelopeId) ?? 0) + (convert(x.amount, from, base, rates) ?? 0),
    );
  }

  const plannedTotal = [...planned.values()].reduce((sum, v) => sum + v, 0);
  const share = (v: number) => (plannedTotal > 0 ? v / plannedTotal : 0);
  const rows = envelopes
    .filter((e) => (planned.get(e.id) ?? 0) > 0 || (spent.get(e.id) ?? 0) > 0)
    .map((envelope) => {
      const p = planned.get(envelope.id) ?? 0;
      const s = spent.get(envelope.id) ?? 0;
      return {
        envelope,
        planned: p,
        spent: s,
        plannedShare: share(p),
        spentShare: share(s),
        used: p > 0 ? s / p : null,
      };
    })
    .sort((a, b) => b.planned - a.planned || b.spent - a.spent);

  return {
    income,
    planned: plannedTotal,
    spent: rows.reduce((sum, row) => sum + row.spent, 0),
    rows,
  };
}
