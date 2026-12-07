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
import { Ledger } from '@entities/ledger';
import { Rates, apiAction } from '@shared/api';
import {
  I18n,
  currencySymbol,
  injectMessages,
  injectMoneyFormat,
  moneyInputValue,
  parseMoney,
} from '@shared/i18n';
import { clearFields, convert, localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdDatePicker } from '@vadem/ui/calendar';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

/** Moves money between two accounts; across currencies it records what actually arrived. */
@Component({
  selector: 'kp-account-transfer-dialog',
  imports: [VdButton, VdDatePicker, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-transfer-dialog.scss',
  templateUrl: './account-transfer-dialog.html',
})
export class AccountTransferDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly rates = inject(Rates);
  private readonly toaster = inject(VdToaster);
  protected readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly open = model(false);
  /** Preselects the account the money leaves. */
  readonly from = input<string | null>(null);

  protected readonly accounts = this.ledger.activeAccounts;
  protected readonly source = signal('');
  protected readonly target = signal('');
  protected readonly amountText = signal('');
  protected readonly receivedText = signal('');
  protected readonly day = signal<string | null>(localDate());
  protected readonly invalid = signal(false);
  protected readonly localeTag = this.i18n.tag;
  protected readonly busy = this.action.busy;

  protected readonly sourceAccount = computed(() =>
    this.accounts().find((a) => a.id === this.source()),
  );
  protected readonly targetAccount = computed(() =>
    this.accounts().find((a) => a.id === this.target()),
  );
  protected readonly targets = computed(() =>
    this.accounts().filter((a) => a.id !== this.source()),
  );
  protected readonly crossCurrency = computed(() => {
    const from = this.sourceAccount();
    const to = this.targetAccount();
    return !!from && !!to && from.currency !== to.currency;
  });
  protected readonly symbol = (currency: string | undefined) =>
    currencySymbol(currency ?? 'UAH', this.i18n.locale());

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        const ids = this.accounts().map((a) => a.id);
        const wanted = this.from();
        this.source.set(wanted && ids.includes(wanted) ? wanted : (ids[0] ?? ''));
        this.target.set('');
        this.amountText.set('');
        this.receivedText.set('');
        this.day.set(localDate());
        this.invalid.set(false);
      });
    });
  }

  protected setSource(id: string | null): void {
    this.source.set(id ?? '');
    if (this.target() === this.source()) this.target.set('');
    this.suggestReceived();
  }

  protected setTarget(id: string | null): void {
    this.target.set(id ?? '');
    this.suggestReceived();
  }

  protected setAmount(text: string): void {
    this.amountText.set(text);
    this.suggestReceived();
  }

  /** The other side of a cross-currency transfer, at the official rate, until edited. */
  private suggestReceived(): void {
    const from = this.sourceAccount();
    const to = this.targetAccount();
    const amount = parseMoney(this.amountText(), this.i18n.locale());
    if (!from || !to || amount === null || !this.crossCurrency()) {
      this.receivedText.set('');
      return;
    }
    const converted = convert(amount, from.currency, to.currency, this.rates.table());
    this.receivedText.set(converted ? moneyInputValue(converted, this.i18n.locale()) : '');
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const from = this.sourceAccount();
    const to = this.targetAccount();
    const amount = parseMoney(this.amountText(), this.i18n.locale());
    const received = this.crossCurrency()
      ? parseMoney(this.receivedText(), this.i18n.locale())
      : amount;
    this.invalid.set(amount === null || received === null);
    if (!from || !to || amount === null || received === null) return;

    const note = String(data.get('note') ?? '').trim();
    const ok = await this.action.run(
      () =>
        this.ledger.moveBetweenAccounts({
          id: crypto.randomUUID(),
          fromAccountId: from.id,
          toAccountId: to.id,
          amountFrom: amount,
          amountTo: received,
          transferredOn: this.day() ?? localDate(),
          note: note || null,
        }),
      { errorTitle: this.t().failed },
    );
    if (!ok) return;
    this.toaster.success(this.t().saved);
    clearFields(form, ['note']);
    this.open.set(false);
  }
}
