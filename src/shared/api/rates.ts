import { Injectable, signal } from '@angular/core';
import { readJson, writeJson } from '../lib/local-storage';
import { localDate } from '../lib/dates';
import type { RateTable } from '../lib/money';

interface CachedRates {
  date: string;
  rates: RateTable;
}

interface NbuRate {
  cc: string;
  rate: number;
}

const NBU_URL = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json';
const CACHE_KEY = 'kp.rates';

/** Turns the NBU's answer into a table. Exported for tests. */
export function toRateTable(rows: readonly NbuRate[]): RateTable {
  const table: Record<string, number> = { UAH: 1 };
  for (const row of rows) {
    if (/^[A-Z]{3}$/.test(row.cc) && row.rate > 0) table[row.cc] = row.rate;
  }
  return table;
}

/**
 * The National Bank's official rates, read straight from its open API (it allows any origin) and
 * kept for the day. Offline, yesterday's rates are better than none. They only convert sums for
 * display and suggest a rate: a real exchange records the rate actually paid.
 */
@Injectable({ providedIn: 'root' })
export class Rates {
  private readonly cached = readJson<CachedRates>(CACHE_KEY);
  readonly table = signal<RateTable>(this.cached?.rates ?? { UAH: 1 });
  readonly date = signal<string | null>(this.cached?.date ?? null);

  constructor() {
    if (this.cached?.date !== localDate()) void this.refresh();
  }

  async refresh(): Promise<void> {
    try {
      const response = await fetch(NBU_URL);
      if (!response.ok) return;
      const table = toRateTable((await response.json()) as NbuRate[]);
      const date = localDate();
      this.table.set(table);
      this.date.set(date);
      writeJson(CACHE_KEY, { date, rates: table } satisfies CachedRates);
    } catch {
      // Offline: the cached table stays.
    }
  }
}
