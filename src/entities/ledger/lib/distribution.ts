import { convert, type RateTable } from '@shared/lib';
import type { DistributionLine, Envelope, Template } from '../model/ledger.types';

export interface DistributionInput {
  /** What is left to distribute, in the income's currency. */
  amount: number;
  currency: string;
  template: Template;
  envelopes: readonly Envelope[];
  baseCurrency: string;
  rates: RateTable;
}

/**
 * Lines a template proposes for an income. Fixed sums come first (the bills), then shares of what
 * is left after them, so "rent 8 000, then 20% to savings" reads the way people mean it. No line
 * takes more than remains. A line into another currency is converted at the given rates, or left
 * at zero when a rate is missing, for the person to fill in.
 */
export function planDistribution(input: DistributionInput): DistributionLine[] {
  const { amount, currency, template, envelopes, baseCurrency, rates } = input;
  const usable = new Map(envelopes.filter((e) => !e.archived).map((e) => [e.id, e]));
  const items = template.items.filter((item) => usable.has(item.envelopeId));

  let left = amount;
  const amounts = new Map<string, number>();
  for (const item of items) {
    if (item.fixedAmount === null) continue;
    const wanted = convert(item.fixedAmount, baseCurrency, currency, rates);
    if (wanted === null) continue;
    const take = Math.min(wanted, left);
    amounts.set(item.envelopeId, take);
    left -= take;
  }
  const afterFixed = left;
  for (const item of items) {
    if (item.percent === null) continue;
    const take = Math.min(Math.round((afterFixed * item.percent) / 100), left);
    amounts.set(item.envelopeId, take);
    left -= take;
  }

  return items
    .map((item) => {
      const envelope = usable.get(item.envelopeId) as Envelope;
      const amountFrom = amounts.get(item.envelopeId) ?? 0;
      const amountTo = convert(amountFrom, currency, envelope.currency, rates) ?? 0;
      return { envelopeId: envelope.id, amountFrom, amountTo };
    })
    .filter((line) => line.amountFrom > 0);
}

/** The sum of a template's shares, to warn when they go past 100%. */
export const percentTotal = (template: Pick<Template, 'items'>): number =>
  template.items.reduce((sum, item) => sum + (item.percent ?? 0), 0);
