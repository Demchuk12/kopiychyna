import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Ledger, incomeBySource, spendingByEnvelope } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, formatPeriod, injectMessages, injectMoneyFormat } from '@shared/i18n';
import type { Period } from '@shared/lib';
import { VD_CARD } from '@vadem/ui/card';
import { VdDonutChart } from '@vadem/ui/chart';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdSegment, VdSegmented } from '@vadem/ui/segmented';
import { MESSAGES } from '../../i18n/messages';

/** An envelope's own colour, the one its icon has on every screen. */
const envelopeColor = (hue: number | null): string =>
  hue === null
    ? 'var(--vd-color-text-accent)'
    : `oklch(from var(--vd-color-text-accent) l c ${hue})`;

export type BreakdownKind = 'spending' | 'income';

/**
 * Where a month's money went, or where it came from: a ring of envelopes (spending) or of sources
 * (income) with the total in the middle and every part listed with its share.
 */
@Component({
  selector: 'kp-month-breakdown',
  imports: [VD_CARD, VdDonutChart, VD_EMPTY_STATE, VdSegment, VdSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './month-breakdown.scss',
  templateUrl: './month-breakdown.html',
})
export class MonthBreakdown {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly i18n = inject(I18n);
  private readonly money = injectMoneyFormat();

  /** The days to show, e.g. a whole month. */
  readonly period = input.required<Period>();

  protected readonly kind = signal<BreakdownKind>('spending');
  private readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');
  /** The chart works in major units; its text goes through the app's money format. */
  protected readonly format = (major: number) => this.money(Math.round(major * 100), this.base());

  protected readonly periodLabel = computed(() => formatPeriod(this.period(), this.i18n.locale()));

  protected readonly parts = computed(() => {
    const rows =
      this.kind() === 'spending'
        ? spendingByEnvelope(
            this.period(),
            this.ledger.expenses(),
            this.ledger.envelopes(),
            this.base(),
            this.rates.table(),
          ).map((row) => ({ name: row.envelope.name, amount: row.amount, hue: row.envelope.color }))
        : incomeBySource(this.period(), this.ledger.incomes(), this.base(), this.rates.table()).map(
            (row) => ({ name: row.source, amount: row.amount, hue: undefined }),
          );
    return {
      categories: rows.map((row) => row.name),
      values: rows.map((row) => row.amount / 100),
      colors: rows.map((row) => (row.hue === undefined ? null : envelopeColor(row.hue))),
    };
  });

  protected setKind(value: string | null): void {
    if (value === 'spending' || value === 'income') this.kind.set(value);
  }
}
