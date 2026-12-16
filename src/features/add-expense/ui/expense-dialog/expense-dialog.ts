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
import { Ledger, readLastAccount, writeLastAccount, type Expense } from '@entities/ledger';
import { apiAction } from '@shared/api';
import {
  I18n,
  currencySymbol,
  injectMessages,
  injectMoneyFormat,
  moneyInputValue,
  parseMoney,
} from '@shared/i18n';
import { clearFields, fillFields, localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdDatePicker } from '@vadem/ui/calendar';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';
import { readLastEnvelope, writeLastEnvelope } from '../../lib/last-envelope';

/** The account select's value when the expense names no account. */
const NO_ACCOUNT = 'none';

/**
 * A sum, an envelope, done: the one form that must be quick on a phone in a shop queue. Given an
 * expense, it corrects that one instead.
 */
@Component({
  selector: 'kp-expense-dialog',
  imports: [VdButton, VdDatePicker, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './expense-dialog.scss',
  templateUrl: './expense-dialog.html',
})
export class ExpenseDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly toaster = inject(VdToaster);
  protected readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly open = model(false);
  /** Preselects an envelope, e.g. when opened from that envelope's page. */
  readonly envelopeId = input<string | null>(null);

  /** The expense to correct; without one the form records a new one. */
  readonly expense = input<Expense | null>(null);
  private readonly form = viewChild<ElementRef<HTMLFormElement>>('form');

  /** An entry keeps its envelope and account even when they were archived since. */
  protected readonly envelopes = computed(() =>
    this.ledger.envelopes().filter((e) => !e.archived || e.id === this.expense()?.envelopeId),
  );
  protected readonly envelope = signal('');
  protected readonly account = signal(NO_ACCOUNT);
  protected readonly noAccount = NO_ACCOUNT;
  protected readonly amountError = signal(false);
  protected readonly today = signal<string | null>(localDate());
  protected readonly localeTag = this.i18n.tag;
  protected readonly busy = this.action.busy;

  /** Accounts that can pay this envelope: the same currency. */
  protected readonly accounts = computed(() => {
    const currency = this.envelopes().find((e) => e.id === this.envelope())?.currency;
    return this.ledger
      .accounts()
      .filter(
        (a) => a.currency === currency && (!a.archived || a.id === this.expense()?.accountId),
      );
  });
  protected readonly keepsAccounts = computed(
    () => this.ledger.activeAccounts().length > 0 || !!this.expense()?.accountId,
  );

  /** What the chosen envelope holds, so that the sum is weighed before it is spent. */
  protected readonly inEnvelope = computed(() => {
    const chosen = this.envelopes().find((e) => e.id === this.envelope());
    return chosen ? this.t().inEnvelope(this.money(chosen.balance, chosen.currency)) : '';
  });

  protected readonly symbol = computed(() => {
    const chosen = this.envelopes().find((e) => e.id === this.envelope());
    return currencySymbol(chosen?.currency ?? 'UAH', this.i18n.locale());
  });

  constructor() {
    // Each opening starts from the likeliest envelope, or from the entry being corrected.
    effect(() => {
      const form = this.form()?.nativeElement;
      if (!this.open() || !form) return;
      // Untracked: a live reload brings the entry anew and must not undo what is being typed.
      untracked(() => {
        const expense = this.expense();
        this.amountError.set(false);
        if (expense) {
          this.envelope.set(expense.envelopeId);
          this.today.set(expense.spentOn);
          this.account.set(expense.accountId ?? NO_ACCOUNT);
          fillFields(form, {
            amount: moneyInputValue(expense.amount, this.i18n.locale()),
            note: expense.note ?? '',
          });
          return;
        }
        const ids = this.envelopes().map((e) => e.id);
        const spending = this.envelopes().find((e) => e.kind === 'spending')?.id ?? ids[0] ?? '';
        const wanted = this.envelopeId() ?? readLastEnvelope();
        this.envelope.set(wanted && ids.includes(wanted) ? wanted : spending);
        this.today.set(localDate());
        this.account.set(readLastAccount() ?? NO_ACCOUNT);
      });
    });
    // Another envelope may need another currency: keep the account only if it still fits.
    effect(() => {
      const ids = this.accounts().map((a) => a.id);
      untracked(() => {
        if (this.account() === NO_ACCOUNT || ids.includes(this.account())) return;
        const last = readLastAccount();
        this.account.set(last && ids.includes(last) ? last : NO_ACCOUNT);
      });
    });
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const amount = parseMoney(String(data.get('amount') ?? ''), this.i18n.locale());
    const envelope = this.envelopes().find((e) => e.id === this.envelope());
    this.amountError.set(amount === null);
    if (amount === null) form.querySelector<HTMLInputElement>('[name=amount]')?.focus();
    if (amount === null || !envelope) return;

    const note = String(data.get('note') ?? '').trim();
    const accountId = this.account() === NO_ACCOUNT ? null : this.account();
    const existing = this.expense();
    const expense = {
      id: existing?.id ?? crypto.randomUUID(),
      envelopeId: envelope.id,
      amount,
      spentOn: this.today() ?? localDate(),
      accountId,
      note: note || null,
    };
    const saved = await this.action.run(
      () => (existing ? this.ledger.updateExpense(expense) : this.ledger.addExpense(expense)),
      { errorTitle: this.t().failed },
    );
    if (!saved) return;
    if (!existing) {
      writeLastEnvelope(envelope.id);
      if (this.keepsAccounts()) writeLastAccount(accountId);
    }
    const title = existing
      ? this.t().updated
      : this.t().saved(this.money(amount, envelope.currency), envelope.name);
    // The ledger has reloaded: an envelope this expense emptied is worth a word right away.
    const balance = this.ledger.envelope(envelope.id)?.balance ?? 0;
    if (balance < 0) {
      const deficit = this.money(-balance, envelope.currency);
      this.toaster.show({ variant: 'warning', title, description: this.t().overspent(deficit) });
    } else {
      this.toaster.success(title);
    }
    clearFields(form, ['amount', 'note']);
    this.open.set(false);
  }
}
