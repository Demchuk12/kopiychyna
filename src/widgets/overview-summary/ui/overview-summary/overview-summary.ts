import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Ledger, monthlyTotals, type EnvelopeKind } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { localDate, total } from '@shared/lib';
import { VD_CARD } from '@vadem/ui/card';
import { VdStat } from '@vadem/ui/stat';
import { MESSAGES } from '../../i18n/messages';

/** What can be spent, what is put aside, and the month so far, in the base currency. */
@Component({
  selector: 'kp-overview-summary',
  imports: [VD_CARD, VdStat],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './overview-summary.scss',
  templateUrl: './overview-summary.html',
})
export class OverviewSummary {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly money = injectMoneyFormat();

  private readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');
  /** Whether any figure mixes currencies, and so depends on the day's rates. */
  private readonly mixed = computed(
    () =>
      this.ledger.envelopes().some((e) => e.currency !== this.base()) ||
      this.ledger.incomes().some((i) => i.currency !== this.base()),
  );

  protected readonly figures = computed(() => {
    const base = this.base();
    const rates = this.rates.table();
    const sum = (kind: EnvelopeKind) =>
      total(
        this.ledger
          .activeEnvelopes()
          .filter((e) => e.kind === kind)
          .map((e) => ({ amount: e.balance, currency: e.currency })),
        base,
        rates,
      ).amount;
    const month = localDate().slice(0, 7);
    const totals = monthlyTotals(
      [month],
      this.ledger.incomes(),
      this.ledger.expenses(),
      this.ledger.envelopes(),
      base,
      rates,
    );
    const caption = this.mixed() ? this.t().approx : undefined;
    return {
      spendable: this.money(sum('spending'), base),
      saved: `${this.t().saved}: ${this.money(sum('saving'), base)}`,
      spent: this.money(totals.spending[0], base),
      income: this.money(totals.income[0], base),
      caption,
    };
  });
}
