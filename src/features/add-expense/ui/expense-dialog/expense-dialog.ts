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
import { Ledger, readLastAccount, writeLastAccount } from '@entities/ledger';
import { apiAction } from '@shared/api';
import { I18n, currencySymbol, injectMessages, injectMoneyFormat, parseMoney } from '@shared/i18n';
import { clearFields, localDate } from '@shared/lib';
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

/** A sum, an envelope, done: the one form that must be quick on a phone in a shop queue. */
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
  private readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly open = model(false);
  /** Preselects an envelope, e.g. when opened from that envelope's page. */
  readonly envelopeId = input<string | null>(null);

  protected readonly envelopes = this.ledger.activeEnvelopes;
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
    return this.ledger.activeAccounts().filter((a) => a.currency === currency);
  });
  protected readonly keepsAccounts = computed(() => this.ledger.activeAccounts().length > 0);

  protected readonly symbol = computed(() => {
    const chosen = this.envelopes().find((e) => e.id === this.envelope());
    return currencySymbol(chosen?.currency ?? 'UAH', this.i18n.locale());
  });

  constructor() {
    // Each opening starts from the likeliest envelope.
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        const ids = this.envelopes().map((e) => e.id);
        const spending = this.envelopes().find((e) => e.kind === 'spending')?.id ?? ids[0] ?? '';
        const wanted = this.envelopeId() ?? readLastEnvelope();
        this.envelope.set(wanted && ids.includes(wanted) ? wanted : spending);
        this.today.set(localDate());
        this.account.set(readLastAccount() ?? NO_ACCOUNT);
        this.amountError.set(false);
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
    if (amount === null || !envelope) return;

    const note = String(data.get('note') ?? '').trim();
    const accountId = this.account() === NO_ACCOUNT ? null : this.account();
    const saved = await this.action.run(
      () =>
        this.ledger.addExpense({
          id: crypto.randomUUID(),
          envelopeId: envelope.id,
          amount,
          spentOn: this.today() ?? localDate(),
          accountId,
          note: note || null,
        }),
      { errorTitle: this.t().failed },
    );
    if (!saved) return;
    writeLastEnvelope(envelope.id);
    if (this.keepsAccounts()) writeLastAccount(accountId);
    this.toaster.success(this.t().saved(this.money(amount, envelope.currency), envelope.name));
    clearFields(form, ['amount', 'note']);
    this.open.set(false);
  }
}
