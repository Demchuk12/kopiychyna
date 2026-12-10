import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, monthlyTotals } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { localDate, total } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdStat } from '@vadem/ui/stat';
import { MESSAGES } from '../../i18n/messages';

/** Key figures in the base currency, and the money still waiting to be distributed. */
@Component({
  selector: 'kp-overview-summary',
  imports: [RouterLink, VdButton, VD_CARD, VdStat],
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
    const active = this.ledger.activeEnvelopes();
    const all = total(
      active.map((e) => ({ amount: e.balance, currency: e.currency })),
      base,
      rates,
    );
    const saved = total(
      active
        .filter((e) => e.kind === 'saving')
        .map((e) => ({ amount: e.balance, currency: e.currency })),
      base,
      rates,
    );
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
      inEnvelopes: this.money(all.amount, base),
      saved: `${this.t().saved}: ${this.money(saved.amount, base)}`,
      spent: this.money(totals.spending[0], base),
      income: this.money(totals.income[0], base),
      caption,
    };
  });

  protected readonly unallocated = computed(() =>
    this.ledger
      .unallocated()
      .map((u) => this.money(u.amount, u.currency))
      .join(' · '),
  );
  protected readonly distributeLink = computed(() => {
    const balances = this.ledger.unallocated();
    return balances.length === 1 ? ['/incomes', 'distribute', balances[0].currency] : ['/incomes'];
  });
}
