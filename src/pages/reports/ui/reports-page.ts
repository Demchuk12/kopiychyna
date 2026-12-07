import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Ledger, monthlyTotals, savingsRate, spendingByEnvelope } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, LOCALE_TAGS, capitalize, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { localDate, monthOf, shiftMonth } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdBarChart } from '@vadem/ui/chart';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { VdStat } from '@vadem/ui/stat';
import { MESSAGES } from '../i18n/messages';

const TREND_MONTHS = 6;

@Component({
  selector: 'kp-reports-page',
  imports: [VdButton, VD_CARD, VdBarChart, VD_EMPTY_STATE, VdIcon, VdStat],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './reports-page.scss',
  templateUrl: './reports-page.html',
})
export class ReportsPage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly i18n = inject(I18n);
  private readonly money = injectMoneyFormat();

  private readonly current = monthOf(localDate());
  protected readonly month = signal(this.current);
  protected readonly isCurrent = computed(() => this.month() === this.current);
  protected readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');
  /** Charts take major units; their labels go through the same money format. */
  protected readonly format = (major: number) => this.money(Math.round(major * 100), this.base());

  protected readonly monthLabel = computed(() =>
    capitalize(
      new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], {
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${this.month()}-15T12:00:00`)),
    ),
  );

  private totals(months: string[]) {
    return monthlyTotals(
      months,
      this.ledger.incomes(),
      this.ledger.expenses(),
      this.ledger.envelopes(),
      this.base(),
      this.rates.table(),
    );
  }

  protected readonly stats = computed(() => {
    const totals = this.totals([this.month()]);
    const rate = savingsRate({ income: totals.income[0], spending: totals.spending[0] });
    return {
      income: this.money(totals.income[0], this.base()),
      spending: this.money(totals.spending[0], this.base()),
      rate: rate === null ? '—' : `${Math.round(rate * 100)}%`,
      sentiment:
        rate === null ? 'neutral' : rate >= 0.2 ? 'positive' : rate < 0.1 ? 'negative' : 'neutral',
    } as const;
  });

  protected readonly trend = computed(() => {
    const months = Array.from({ length: TREND_MONTHS }, (_, i) =>
      shiftMonth(this.month(), i - TREND_MONTHS + 1),
    );
    const totals = this.totals(months);
    const short = new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], { month: 'short' });
    return {
      categories: months.map((m) => short.format(new Date(`${m}-15T12:00:00`))),
      series: [
        { name: this.t().income, values: totals.income.map((v) => v / 100) },
        { name: this.t().spending, values: totals.spending.map((v) => v / 100) },
      ],
    };
  });

  protected readonly byEnvelope = computed(() => {
    const rows = spendingByEnvelope(
      this.month(),
      this.ledger.expenses(),
      this.ledger.envelopes(),
      this.base(),
      this.rates.table(),
    );
    return {
      categories: rows.map((row) => row.envelope.name),
      series: [{ name: this.t().spending, values: rows.map((row) => row.amount / 100) }],
      height: Math.max(160, rows.length * 40 + 40),
    };
  });

  protected readonly ratesNote = computed(() => {
    const mixed =
      this.ledger.envelopes().some((e) => e.currency !== this.base()) ||
      this.ledger.incomes().some((i) => i.currency !== this.base());
    const date = this.rates.date();
    return mixed && date ? this.t().rates(date) : '';
  });

  protected shift(offset: number): void {
    const next = shiftMonth(this.month(), offset);
    if (next <= this.current) this.month.set(next);
  }
}
