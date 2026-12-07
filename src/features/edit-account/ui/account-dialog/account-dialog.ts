import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { ACCOUNT_KINDS, Ledger, type AccountKind, type AccountWithBalance } from '@entities/ledger';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import { I18n, currencySymbol, injectMessages, moneyInputValue, parseMoney } from '@shared/i18n';
import { CURRENCIES, clearFields } from '@shared/lib';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { VdButton } from '@vadem/ui/button';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { MESSAGES } from '../../i18n/messages';

/** The owner select's value for an account of both partners. */
const SHARED = 'shared';
const LAST4 = /^\d{4}$/;
const ZERO = /^0+(?:[.,]0*)?$/;

/** Creates an account, or edits one (`account` set), including archiving it. */
@Component({
  selector: 'kp-account-dialog',
  imports: [VdAlertDialog, VdButton, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-dialog.scss',
  templateUrl: './account-dialog.html',
})
export class AccountDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly action = apiAction();

  readonly open = model(false);
  readonly account = input<AccountWithBalance | null>(null);

  protected readonly kinds = ACCOUNT_KINDS;
  protected readonly currencies = CURRENCIES;
  protected readonly members = this.membership.members;
  protected readonly shared = SHARED;
  protected readonly busy = this.action.busy;

  protected readonly kind = signal<AccountKind>('debit');
  protected readonly currency = signal('UAH');
  protected readonly owner = signal(SHARED);
  protected readonly last4Error = signal(false);
  protected readonly limitError = signal(false);
  protected readonly openingError = signal(false);
  protected readonly confirmingArchive = signal(false);

  protected readonly card = computed(() => this.kind() === 'debit' || this.kind() === 'credit');
  protected readonly symbol = computed(() => currencySymbol(this.currency(), this.i18n.locale()));
  protected readonly limitText = computed(() => this.amountText(this.account()?.creditLimit));
  protected readonly openingText = computed(() => {
    const opening = this.account()?.openingBalance ?? 0;
    return this.amountText(Math.abs(opening));
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const account = this.account();
      untracked(() => {
        this.kind.set(account?.kind ?? 'debit');
        this.currency.set(account?.currency ?? this.membership.household()?.baseCurrency ?? 'UAH');
        this.owner.set(
          account ? (account.ownerId ?? SHARED) : (this.membership.me()?.userId ?? SHARED),
        );
        this.last4Error.set(false);
        this.limitError.set(false);
        this.openingError.set(false);
      });
    });
  }

  protected setKind(value: string | null): void {
    if (value && (ACCOUNT_KINDS as readonly string[]).includes(value)) {
      this.kind.set(value as AccountKind);
    }
  }

  private amountText(minor: number | null | undefined): string {
    return minor ? moneyInputValue(minor, this.i18n.locale()) : '';
  }

  /** An optional sum: empty or zero is null, anything else must be a positive amount. */
  private optionalAmount(text: string): { value: number | null; valid: boolean } {
    if (text === '' || ZERO.test(text)) return { value: null, valid: true };
    const value = parseMoney(text, this.i18n.locale());
    return { value, valid: value !== null };
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const kind = this.kind();
    const last4 = this.card() ? String(data.get('last4') ?? '').trim() : '';
    const limit = this.optionalAmount(
      kind === 'credit' ? String(data.get('limit') ?? '').trim() : '',
    );
    const opening = this.optionalAmount(String(data.get('opening') ?? '').trim());
    this.last4Error.set(last4 !== '' && !LAST4.test(last4));
    this.limitError.set(!limit.valid);
    this.openingError.set(!opening.valid);
    if (this.last4Error() || !limit.valid || !opening.valid) return;

    const existing = this.account();
    const openingBalance = (opening.value ?? 0) * (kind === 'credit' ? -1 : 1);
    const ok = await this.action.run(
      () =>
        this.ledger.saveAccount({
          id: existing?.id ?? crypto.randomUUID(),
          name: String(data.get('name') ?? '').trim(),
          kind,
          currency: this.currency(),
          ownerId: this.owner() === SHARED ? null : this.owner(),
          last4: last4 || null,
          creditLimit: kind === 'credit' ? limit.value : null,
          openingBalance,
          sort: existing ? undefined : this.ledger.accounts().length,
        }),
      { errorTitle: this.t().failed },
    );
    if (ok) {
      if (!existing) clearFields(form, ['name', 'last4', 'limit', 'opening']);
      this.open.set(false);
    }
  }

  protected readonly archive = async (): Promise<void> => {
    const account = this.account();
    if (!account) return;
    await this.ledger.setAccountArchived(account.id, !account.archived);
    this.open.set(false);
  };

  protected restore(): void {
    void this.action.run(this.archive);
  }
}
