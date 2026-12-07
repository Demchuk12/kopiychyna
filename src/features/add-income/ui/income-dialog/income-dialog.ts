import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  model,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { Ledger, readLastAccount, writeLastAccount } from '@entities/ledger';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import { I18n, injectMessages, injectMoneyFormat, parseMoney } from '@shared/i18n';
import { clearFields, CURRENCIES, localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdDatePicker } from '@vadem/ui/calendar';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

/** The account select's value when the income names no account. */
const NO_ACCOUNT = 'none';

/** Records money that came in, then goes straight to distributing it. */
@Component({
  selector: 'kp-income-dialog',
  imports: [VdButton, VdDatePicker, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './income-dialog.scss',
  templateUrl: './income-dialog.html',
})
export class IncomeDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly router = inject(Router);
  private readonly toaster = inject(VdToaster);
  private readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly open = model(false);

  protected readonly currencies = CURRENCIES;
  protected readonly currency = signal('UAH');
  protected readonly account = signal(NO_ACCOUNT);
  protected readonly noAccount = NO_ACCOUNT;
  protected readonly accounts = this.ledger.activeAccounts;
  protected readonly today = signal<string | null>(localDate());
  protected readonly localeTag = this.i18n.tag;
  protected readonly amountError = signal(false);
  protected readonly busy = this.action.busy;
  /** Earlier sources, offered as suggestions. */
  protected readonly sources = computed(() => [
    ...new Set(this.ledger.incomes().map((income) => income.source)),
  ]);

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        this.currency.set(this.membership.household()?.baseCurrency ?? 'UAH');
        const last = this.accounts().find((a) => a.id === readLastAccount());
        this.setAccount(last?.id ?? NO_ACCOUNT);
        this.today.set(localDate());
        this.amountError.set(false);
      });
    });
  }

  /** Money lands in the account's currency: choosing an account chooses the currency. */
  protected setAccount(id: string | null): void {
    const account = this.accounts().find((a) => a.id === id);
    this.account.set(account?.id ?? NO_ACCOUNT);
    if (account) this.currency.set(account.currency);
  }

  protected setCurrency(code: string | null): void {
    if (!code) return;
    this.currency.set(code);
    const account = this.accounts().find((a) => a.id === this.account());
    if (account && account.currency !== code) this.account.set(NO_ACCOUNT);
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const amount = parseMoney(String(data.get('amount') ?? ''), this.i18n.locale());
    this.amountError.set(amount === null);
    if (amount === null) return;

    const id = crypto.randomUUID();
    const note = String(data.get('note') ?? '').trim();
    const accountId = this.account() === NO_ACCOUNT ? null : this.account();
    const ok = await this.action.run(
      () =>
        this.ledger.addIncome({
          id,
          amount,
          currency: this.currency(),
          receivedOn: this.today() ?? localDate(),
          source: String(data.get('source') ?? '').trim(),
          accountId,
          note: note || null,
        }),
      { errorTitle: this.t().failed },
    );
    if (!ok) return;
    if (this.accounts().length > 0) writeLastAccount(accountId);
    this.toaster.success(this.t().saved(this.money(amount, this.currency())));
    clearFields(form, ['amount', 'source', 'note']);
    this.open.set(false);
    await this.router.navigate(['/incomes', id]);
  }
}
