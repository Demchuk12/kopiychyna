import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VD_CARD } from '@vadem/ui/card';
import { VdIcon } from '@vadem/ui/icon';
import { ACCOUNT_ICONS } from '../../config/ledger.config';
import { MESSAGES } from '../../i18n/messages';
import type { AccountWithBalance } from '../../model/ledger.types';

/** An account at a glance: what it is, whose, and what is on it. Actions go in its content. */
@Component({
  selector: 'kp-account-card',
  imports: [VD_CARD, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-card.scss',
  templateUrl: './account-card.html',
})
export class AccountCard {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly money = injectMoneyFormat();
  readonly account = input.required<AccountWithBalance>();
  /** The owner's name; null for a shared account. */
  readonly owner = input<string | null>(null);

  protected readonly icon = computed(() => ACCOUNT_ICONS[this.account().kind]);
  protected readonly details = computed(() => {
    const { kind, last4 } = this.account();
    return [
      this.t().accountKinds[kind],
      last4 ? `••••\u00a0${last4}` : null,
      this.owner() ?? this.t().shared,
    ]
      .filter(Boolean)
      .join(' · ');
  });
}
