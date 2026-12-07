/** Hryvnias per one unit of each currency; UAH is 1. */
export type RateTable = Readonly<Record<string, number>>;

/** Currencies the app offers. Every one has two minor units. */
export const CURRENCIES = ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Minor units (kopiyky, cents) of a sum typed in major units. */
export const toMinor = (major: number): number => Math.round(major * 100);
export const toMajor = (minor: number): number => minor / 100;

/**
 * A sum in another currency at the given rates, or null when a rate is missing. Rates are
 * hryvnias per unit, so every conversion passes through the hryvnia.
 */
export function convert(minor: number, from: string, to: string, rates: RateTable): number | null {
  if (from === to) return minor;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (!fromRate || !toRate) return null;
  return Math.round((minor * fromRate) / toRate);
}

/** Sums by currency, converted into one; amounts without a rate are left out and reported. */
export function total(
  amounts: readonly { amount: number; currency: string }[],
  into: string,
  rates: RateTable,
): { amount: number; complete: boolean } {
  let amount = 0;
  let complete = true;
  for (const item of amounts) {
    const converted = convert(item.amount, item.currency, into, rates);
    if (converted === null) complete = false;
    else amount += converted;
  }
  return { amount, complete };
}
