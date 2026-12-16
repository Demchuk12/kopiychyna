import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Ledger, readLastAccount, writeLastAccount, type Income } from '@entities/ledger';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import { I18n, injectMessages, injectMoneyFormat, moneyInputValue, parseMoney } from '@shared/i18n';
import { clearFields, CURRENCIES, fillFields, localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdDatePicker } from '@vadem/ui/calendar';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField, vdUniqueId } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

/** The account select's value when the income names no account. */
const NO_ACCOUNT = 'none';

/**
 * Records money that came in, then goes straight to distributing it. Given an income, it corrects
 * that one instead and stays where it was opened.
 */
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
  /** The income to correct; without one the form records a new one. */
  readonly income = input<Income | null>(null);
  private readonly form = viewChild<ElementRef<HTMLFormElement>>('form');
  protected readonly sourcesId = vdUniqueId('kp-income-sources');

  /** What already went into envelopes: the sum cannot go below it, nor the currency change. */
  private readonly distributed = computed(() => {
    const income = this.income();
    return income ? income.amount - (this.ledger.remaining().get(income.id) ?? 0) : 0;
  });
  protected readonly currencyLocked = computed(() => this.distributed() > 0);

  protected readonly currencies = CURRENCIES;
  protected readonly currency = signal('UAH');
  protected readonly account = signal(NO_ACCOUNT);
  protected readonly noAccount = NO_ACCOUNT;
  protected readonly accounts = computed(() => {
    const income = this.income();
    return this.ledger
      .accounts()
      .filter((a) => !a.archived || a.id === income?.accountId)
      .filter((a) => !this.currencyLocked() || a.currency === income?.currency);
  });
  protected readonly today = signal<string | null>(localDate());
  protected readonly localeTag = this.i18n.tag;
  protected readonly amountError = signal('');
  protected readonly sourceError = signal('');
  protected readonly busy = this.action.busy;
  /** Earlier sources, offered as suggestions. */
  protected readonly sources = computed(() => [
    ...new Set(this.ledger.incomes().map((income) => income.source)),
  ]);

  constructor() {
    effect(() => {
      const form = this.form()?.nativeElement;
      if (!this.open() || !form) return;
      // Untracked: a live reload brings the entry anew and must not undo what is being typed.
      untracked(() => {
        const income = this.income();
        this.amountError.set('');
        this.sourceError.set('');
        if (income) {
          this.currency.set(income.currency);
          this.account.set(income.accountId ?? NO_ACCOUNT);
          this.today.set(income.receivedOn);
          fillFields(form, {
            amount: moneyInputValue(income.amount, this.i18n.locale()),
            source: income.source,
            note: income.note ?? '',
          });
          return;
        }
        this.currency.set(this.membership.household()?.baseCurrency ?? 'UAH');
        const last = this.accounts().find((a) => a.id === readLastAccount());
        this.setAccount(last?.id ?? NO_ACCOUNT);
        this.today.set(localDate());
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
    const source = String(data.get('source') ?? '').trim();
    const tooSmall = amount !== null && amount < this.distributed();
    this.amountError.set(
      amount === null
        ? this.t().amountInvalid
        : tooSmall
          ? this.t().belowDistributed(this.money(this.distributed(), this.currency()))
          : '',
    );
    this.sourceError.set(source ? '' : this.t().sourceInvalid);
    if (amount === null || tooSmall || !source) {
      const wrong = this.amountError() ? 'amount' : 'source';
      form.querySelector<HTMLInputElement>(`[name=${wrong}]`)?.focus();
      return;
    }

    const existing = this.income();
    const id = existing?.id ?? crypto.randomUUID();
    const note = String(data.get('note') ?? '').trim();
    const accountId = this.account() === NO_ACCOUNT ? null : this.account();
    const income = {
      id,
      amount,
      currency: this.currency(),
      receivedOn: this.today() ?? localDate(),
      source,
      accountId,
      note: note || null,
    };
    const ok = await this.action.run(
      () => (existing ? this.ledger.updateIncome(income) : this.ledger.addIncome(income)),
      { errorTitle: this.t().failed },
    );
    if (!ok) return;
    if (existing) {
      this.toaster.success(this.t().updated);
      this.open.set(false);
      return;
    }
    if (this.accounts().length > 0) writeLastAccount(accountId);
    this.toaster.success(this.t().saved(this.money(amount, this.currency())));
    clearFields(form, ['amount', 'source', 'note']);
    this.open.set(false);
    await this.router.navigate(['/incomes', id]);
  }
}
