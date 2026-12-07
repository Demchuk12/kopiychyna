import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, incomeBySource, spendingByEnvelope } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, LOCALE_TAGS, capitalize, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdDonutChart } from '@vadem/ui/chart';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { VdSegment, VdSegmented } from '@vadem/ui/segmented';
import { MESSAGES } from '../../i18n/messages';

export type BreakdownKind = 'spending' | 'income';

/**
 * Where a month's money went, or where it came from: a ring of envelopes (spending) or of sources
 * (income) with the total in the middle and every part listed with its share.
 */
@Component({
  selector: 'kp-month-breakdown',
  imports: [
    RouterLink,
    VdButton,
    VD_CARD,
    VdDonutChart,
    VD_EMPTY_STATE,
    VdIcon,
    VdSegment,
    VdSegmented,
  ],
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

  /** Month as YYYY-MM. */
  readonly month = input.required<string>();
  /** On the overview: fewer slices and a link to the reports. */
  readonly compact = input(false, { transform: booleanAttribute });

  protected readonly kind = signal<BreakdownKind>('spending');
  private readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');
  /** The chart works in major units; its text goes through the app's money format. */
  protected readonly format = (major: number) => this.money(Math.round(major * 100), this.base());

  protected readonly monthLabel = computed(() =>
    capitalize(
      new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], {
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${this.month()}-15T12:00:00`)),
    ),
  );

  protected readonly parts = computed(() => {
    const rows =
      this.kind() === 'spending'
        ? spendingByEnvelope(
            this.month(),
            this.ledger.expenses(),
            this.ledger.envelopes(),
            this.base(),
            this.rates.table(),
          ).map((row) => ({ name: row.envelope.name, amount: row.amount }))
        : incomeBySource(this.month(), this.ledger.incomes(), this.base(), this.rates.table()).map(
            (row) => ({ name: row.source, amount: row.amount }),
          );
    return {
      categories: rows.map((row) => row.name),
      values: rows.map((row) => row.amount / 100),
    };
  });

  protected setKind(value: string | null): void {
    if (value === 'spending' || value === 'income') this.kind.set(value);
  }
}
