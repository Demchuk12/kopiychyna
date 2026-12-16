import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, periodPlan, type PlanRow } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, formatPeriod, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { isWholeMonths, type Period } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdProgress } from '@vadem/ui/progress';
import { MESSAGES } from '../../i18n/messages';

/**
 * The month's plan beside what came of it: how the month's income was split into envelopes, in
 * shares, and what each envelope spent of its own part.
 */
@Component({
  selector: 'kp-month-plan',
  imports: [RouterLink, VdButton, VD_CARD, VD_EMPTY_STATE, VdProgress],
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

  /** The days to show, e.g. a whole month. */
  readonly period = input.required<Period>();

  private readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');

  protected readonly plan = computed(() =>
    periodPlan(
      this.period(),
      this.ledger.incomes(),
      this.ledger.allocations(),
      this.ledger.expenses(),
      this.ledger.envelopes(),
      this.base(),
      this.rates.table(),
    ),
  );

  /** One calendar month: the card is "the month's plan". */
  protected readonly oneMonth = computed(() => {
    const { from, to } = this.period();
    return isWholeMonths(this.period()) && from.slice(0, 7) === to.slice(0, 7);
  });
  protected readonly periodLabel = computed(() => formatPeriod(this.period(), this.i18n.locale()));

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
