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
import {
  Ledger,
  type Frequency,
  type RecurringKind,
  type RecurringPayment,
} from '@entities/ledger';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import { I18n, currencySymbol, injectMessages, moneyInputValue, parseMoney } from '@shared/i18n';
import { CURRENCIES, localDate } from '@shared/lib';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { VdButton } from '@vadem/ui/button';
import { VdDatePicker } from '@vadem/ui/calendar';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { MESSAGES } from '../../i18n/messages';

/** The account select's value when the payment names no account. */
const NO_ACCOUNT = 'none';
const KINDS: readonly RecurringKind[] = ['expense', 'income'];
const FREQUENCIES: readonly Frequency[] = ['weekly', 'monthly', 'yearly'];

/** Creates a recurring payment, or edits or deletes one (`payment` set). */
@Component({
  selector: 'kp-recurring-dialog',
  imports: [VdAlertDialog, VdButton, VdDatePicker, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recurring-dialog.scss',
  templateUrl: './recurring-dialog.html',
})
export class RecurringDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly action = apiAction();

  readonly open = model(false);
  readonly payment = input<RecurringPayment | null>(null);

  protected readonly kinds = KINDS;
  protected readonly frequencies = FREQUENCIES;
  protected readonly currencies = CURRENCIES;
  protected readonly noAccount = NO_ACCOUNT;
  protected readonly envelopes = this.ledger.activeEnvelopes;
  protected readonly localeTag = this.i18n.tag;
  protected readonly busy = this.action.busy;

  protected readonly kind = signal<RecurringKind>('expense');
  protected readonly envelope = signal<string | null>(null);
  protected readonly incomeCurrency = signal('UAH');
  protected readonly account = signal(NO_ACCOUNT);
  protected readonly frequency = signal<Frequency>('monthly');
  protected readonly next = signal<string | null>(localDate());
  protected readonly amountError = signal(false);
  protected readonly confirmingDelete = signal(false);

  /** An expense is in its envelope's currency; an income in the one chosen. */
  protected readonly currency = computed(() =>
    this.kind() === 'expense'
      ? (this.ledger.envelope(this.envelope() ?? '')?.currency ?? this.incomeCurrency())
      : this.incomeCurrency(),
  );
  protected readonly symbol = computed(() => currencySymbol(this.currency(), this.i18n.locale()));
  protected readonly accounts = computed(() =>
    this.ledger.activeAccounts().filter((a) => a.currency === this.currency()),
  );
  protected readonly amountText = computed(() => {
    const amount = this.payment()?.amount;
    return amount ? moneyInputValue(amount, this.i18n.locale()) : '';
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const payment = this.payment();
      untracked(() => {
        this.kind.set(payment?.kind ?? 'expense');
        this.envelope.set(payment?.envelopeId ?? this.envelopes()[0]?.id ?? null);
        this.incomeCurrency.set(
          payment?.currency ?? this.membership.household()?.baseCurrency ?? 'UAH',
        );
        this.account.set(payment?.accountId ?? NO_ACCOUNT);
        this.frequency.set(payment?.frequency ?? 'monthly');
        this.next.set(payment?.nextDue ?? localDate());
        this.amountError.set(false);
      });
    });
    // An account in another currency cannot pay this one.
    effect(() => {
      const id = this.account();
      if (id !== NO_ACCOUNT && !this.accounts().some((a) => a.id === id)) {
        this.account.set(NO_ACCOUNT);
      }
    });
  }

  protected setKind(value: string | null): void {
    if (value === 'expense' || value === 'income') this.kind.set(value);
  }

  protected setFrequency(value: string | null): void {
    if (value && (FREQUENCIES as readonly string[]).includes(value)) {
      this.frequency.set(value as Frequency);
    }
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const amount = parseMoney(String(data.get('amount') ?? ''), this.i18n.locale());
    this.amountError.set(amount === null);
    if (amount === null) return;

    const existing = this.payment();
    const next = this.next() ?? localDate();
    // Keeping the date and frequency keeps the schedule's anchor: a payment on the 31st stays there.
    const unchanged =
      existing && existing.nextDue === next && existing.frequency === this.frequency();
    const kind = this.kind();
    const ok = await this.action.run(
      () =>
        this.ledger.saveRecurring({
          id: existing?.id ?? crypto.randomUUID(),
          kind,
          name: String(data.get('name') ?? '').trim(),
          amount,
          currency: this.currency(),
          envelopeId: kind === 'expense' ? this.envelope() : null,
          accountId: this.account() === NO_ACCOUNT ? null : this.account(),
          frequency: this.frequency(),
          startsOn: unchanged ? existing.startsOn : next,
        }),
      { errorTitle: this.t().failed },
    );
    if (ok) this.open.set(false);
  }

  protected readonly remove = async (): Promise<void> => {
    const payment = this.payment();
    if (!payment) return;
    await this.ledger.deleteRecurring(payment.id);
    this.open.set(false);
  };
}
