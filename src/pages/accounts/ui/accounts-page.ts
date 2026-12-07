import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  AccountCard,
  Ledger,
  type AccountTransfer,
  type AccountWithBalance,
} from '@entities/ledger';
import { Membership } from '@entities/session';
import { AccountDialog } from '@features/edit-account';
import { AccountTransferDialog } from '@features/transfer-between-accounts';
import { Rates } from '@shared/api';
import { I18n, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { total } from '@shared/lib';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { VdStat } from '@vadem/ui/stat';
import { MESSAGES } from '../i18n/messages';

/** Where the money lies: every account with its balance, and the transfers between them. */
@Component({
  selector: 'kp-accounts-page',
  imports: [
    AccountCard,
    AccountDialog,
    AccountTransferDialog,
    VdAlertDialog,
    VdButton,
    VD_CARD,
    VD_EMPTY_STATE,
    VdIcon,
    VdStat,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './accounts-page.scss',
  templateUrl: './accounts-page.html',
})
export class AccountsPage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly i18n = inject(I18n);
  protected readonly money = injectMoneyFormat();

  protected readonly editing = signal(false);
  protected readonly chosen = signal<AccountWithBalance | null>(null);
  protected readonly transferring = signal(false);
  protected readonly deleting = signal<AccountTransfer | null>(null);

  protected readonly active = this.ledger.activeAccounts;
  protected readonly archived = computed(() => this.ledger.accounts().filter((a) => a.archived));
  protected readonly transfers = this.ledger.accountTransfers;

  private readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');

  /** Accounts against envelopes: both say how much the household has, from two sides. */
  protected readonly summary = computed(() => {
    const base = this.base();
    const rates = this.rates.table();
    const accounts = this.active();
    const onAccounts = total(
      accounts.map((a) => ({ amount: a.balance, currency: a.currency })),
      base,
      rates,
    ).amount;
    const envelopes = this.ledger.activeEnvelopes();
    const unallocated = this.ledger.unallocated();
    const inEnvelopes = total(
      [...envelopes.map((e) => ({ amount: e.balance, currency: e.currency })), ...unallocated],
      base,
      rates,
    ).amount;
    const mixed = [...accounts, ...envelopes, ...unallocated].some((x) => x.currency !== base);
    return {
      onAccounts: this.money(onAccounts, base),
      inEnvelopes: this.money(inEnvelopes, base),
      gap: onAccounts === inEnvelopes ? null : this.money(Math.abs(onAccounts - inEnvelopes), base),
      caption: mixed ? this.t().approx : undefined,
    };
  });

  private readonly days = computed(
    () => new Intl.DateTimeFormat(this.i18n.tag(), { day: 'numeric', month: 'short' }),
  );

  protected day(date: string): string {
    return this.days().format(new Date(`${date}T12:00:00`));
  }

  protected owner(account: AccountWithBalance): string | null {
    if (!account.ownerId) return null;
    return this.membership.members().find((m) => m.userId === account.ownerId)?.displayName ?? null;
  }

  protected name(id: string): string {
    return this.ledger.account(id)?.name ?? '—';
  }

  protected currency(id: string): string {
    return this.ledger.account(id)?.currency ?? this.base();
  }

  protected add(): void {
    this.chosen.set(null);
    this.editing.set(true);
  }

  protected edit(account: AccountWithBalance): void {
    this.chosen.set(account);
    this.editing.set(true);
  }

  protected readonly remove = async (): Promise<void> => {
    const transfer = this.deleting();
    if (transfer) await this.ledger.deleteAccountTransfer(transfer.id);
  };

  protected setDeleting(open: boolean): void {
    if (!open) this.deleting.set(null);
  }
}
