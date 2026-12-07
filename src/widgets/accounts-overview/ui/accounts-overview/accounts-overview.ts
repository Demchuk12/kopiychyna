import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ACCOUNT_ICONS, Ledger } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { total } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../../i18n/messages';

/** The accounts' balances in one card, and the way to the accounts page. */
@Component({
  selector: 'kp-accounts-overview',
  imports: [RouterLink, VdButton, VD_CARD, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './accounts-overview.scss',
  templateUrl: './accounts-overview.html',
})
export class AccountsOverview {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  protected readonly money = injectMoneyFormat();
  protected readonly icons = ACCOUNT_ICONS;

  protected readonly accounts = this.ledger.activeAccounts;
  protected readonly total = computed(() => {
    const base = this.membership.household()?.baseCurrency ?? 'UAH';
    const sum = total(
      this.accounts().map((a) => ({ amount: a.balance, currency: a.currency })),
      base,
      this.rates.table(),
    );
    return this.money(sum.amount, base);
  });
}
