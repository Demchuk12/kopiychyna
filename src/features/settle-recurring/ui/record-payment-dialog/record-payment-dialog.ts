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
import { Router } from '@angular/router';
import { Ledger, type RecurringPayment } from '@entities/ledger';
import { apiAction } from '@shared/api';
import {
  I18n,
  currencySymbol,
  injectMessages,
  injectMoneyFormat,
  moneyInputValue,
  parseMoney,
} from '@shared/i18n';
import { localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdDatePicker } from '@vadem/ui/calendar';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

/** The account select's value when the entry names no account. */
const NO_ACCOUNT = 'none';

/**
 * Records a payment's current occurrence with this time's sum. An income then goes on to be
 * distributed, like any other.
 */
@Component({
  selector: 'kp-record-payment-dialog',
  imports: [VdButton, VdDatePicker, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './record-payment-dialog.scss',
  templateUrl: './record-payment-dialog.html',
})
export class RecordPaymentDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly router = inject(Router);
  private readonly toaster = inject(VdToaster);
  private readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly open = model(false);
  readonly payment = input<RecurringPayment | null>(null);

  protected readonly noAccount = NO_ACCOUNT;
  protected readonly localeTag = this.i18n.tag;
  protected readonly busy = this.action.busy;
  protected readonly date = signal<string | null>(localDate());
  protected readonly account = signal(NO_ACCOUNT);
  protected readonly amountError = signal(false);

  protected readonly symbol = computed(() =>
    currencySymbol(this.payment()?.currency ?? 'UAH', this.i18n.locale()),
  );
  protected readonly accounts = computed(() =>
    this.ledger.activeAccounts().filter((a) => a.currency === this.payment()?.currency),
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
        const today = localDate();
        // Paid on the due day, unless that day is still ahead.
        this.date.set(payment && payment.nextDue < today ? payment.nextDue : today);
        const account = this.accounts().find((a) => a.id === payment?.accountId);
        this.account.set(account?.id ?? NO_ACCOUNT);
        this.amountError.set(false);
      });
    });
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const payment = this.payment();
    if (!payment) return;
    const data = new FormData(event.target as HTMLFormElement);
    const amount = parseMoney(String(data.get('amount') ?? ''), this.i18n.locale());
    this.amountError.set(amount === null);
    if (amount === null) return;

    const id = crypto.randomUUID();
    const ok = await this.action.run(
      () =>
        this.ledger.recordRecurring(payment.id, payment.nextDue, {
          id,
          amount,
          on: this.date() ?? localDate(),
          accountId: this.account() === NO_ACCOUNT ? null : this.account(),
        }),
      { errorTitle: this.t().failed },
    );
    if (!ok) return;
    this.toaster.success(this.t().recorded(this.money(amount, payment.currency)));
    this.open.set(false);
    if (payment.kind === 'income') await this.router.navigate(['/incomes', id]);
  }
}
