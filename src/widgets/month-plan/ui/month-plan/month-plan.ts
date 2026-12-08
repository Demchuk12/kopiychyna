import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, monthPlan, type PlanRow } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, LOCALE_TAGS, capitalize, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { VdProgress } from '@vadem/ui/progress';
import { MESSAGES } from '../../i18n/messages';

/** Rows shown on the overview; the rest are in the reports. */
const COMPACT_ROWS = 4;

/**
 * The month's plan beside what came of it: how the month's income was split into envelopes, in
 * shares, and what each envelope spent, as a share of the same plan and of its own part.
 */
@Component({
  selector: 'kp-month-plan',
  imports: [RouterLink, VdButton, VD_CARD, VD_EMPTY_STATE, VdIcon, VdProgress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './month-plan.scss',
  templateUrl: './month-plan.html',
})
export class MonthPlanCard {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly i18n = inject(I18n);
  private readonly moneyFormat = injectMoneyFormat();

  /** Month as YYYY-MM. */
  readonly month = input.required<string>();
  /** On the overview: the largest parts only and a link to the reports. */
  readonly compact = input(false, { transform: booleanAttribute });

  private readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');

  protected readonly plan = computed(() =>
    monthPlan(
      this.month(),
      this.ledger.incomes(),
      this.ledger.allocations(),
      this.ledger.expenses(),
      this.ledger.envelopes(),
      this.base(),
      this.rates.table(),
    ),
  );

  protected readonly rows = computed(() => {
    const rows = this.plan().rows;
    return this.compact() ? rows.slice(0, COMPACT_ROWS) : rows;
  });
  protected readonly hidden = computed(() => this.plan().rows.length - this.rows().length);

  protected readonly monthLabel = computed(() =>
    capitalize(
      new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], {
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${this.month()}-15T12:00:00`)),
    ),
  );

  protected money(minor: number): string {
    return this.moneyFormat(minor, this.base());
  }

  protected percent(share: number): string {
    return share > 0 && share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`;
  }

  /** Over its part of the plan: shown in red with how much over. */
  protected over(row: PlanRow): boolean {
    return row.used !== null && row.used > 1;
  }

  protected variant(row: PlanRow): 'accent' | 'warning' | 'danger' {
    if (this.over(row)) return 'danger';
    return (row.used ?? 0) >= 0.9 ? 'warning' : 'accent';
  }
}
