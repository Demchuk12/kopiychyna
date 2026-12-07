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
import { Ledger, type EnvelopeWithBalance } from '@entities/ledger';
import { Rates, apiAction } from '@shared/api';
import {
  I18n,
  currencySymbol,
  injectMessages,
  injectMoneyFormat,
  moneyInputValue,
  parseMoney,
} from '@shared/i18n';
import { clearFields, convert } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

/** Moves money from one envelope to another; across currencies it records the rate used. */
@Component({
  selector: 'kp-transfer-dialog',
  imports: [VdButton, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './transfer-dialog.scss',
  templateUrl: './transfer-dialog.html',
})
export class TransferDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly rates = inject(Rates);
  private readonly toaster = inject(VdToaster);
  protected readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly open = model(false);
  readonly from = input.required<EnvelopeWithBalance>();
  readonly to = input<string | null>(null);

  protected readonly target = signal('');
  protected readonly amountText = signal('');
  protected readonly receivedText = signal('');
  protected readonly invalid = signal(false);
  protected readonly busy = this.action.busy;

  protected readonly targets = computed(() =>
    this.ledger.activeEnvelopes().filter((e) => e.id !== this.from().id),
  );
  protected readonly targetEnvelope = computed(() =>
    this.targets().find((e) => e.id === this.target()),
  );
  protected readonly crossCurrency = computed(
    () => !!this.targetEnvelope() && this.targetEnvelope()?.currency !== this.from().currency,
  );
  protected readonly symbol = (currency: string) => currencySymbol(currency, this.i18n.locale());

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        const wanted = this.to();
        const ids = this.targets().map((e) => e.id);
        this.target.set(wanted && ids.includes(wanted) ? wanted : '');
        // Covering an overspent envelope: suggest exactly its deficit.
        const deficit = wanted ? -(this.ledger.envelope(wanted)?.balance ?? 0) : 0;
        this.amountText.set(deficit > 0 ? moneyInputValue(deficit, this.i18n.locale()) : '');
        this.invalid.set(false);
        this.suggestReceived();
      });
    });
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
    const target = this.targetEnvelope();
    const amount = parseMoney(this.amountText(), this.i18n.locale());
    if (!target || amount === null || !this.crossCurrency()) {
      this.receivedText.set('');
      return;
    }
    const converted = convert(amount, this.from().currency, target.currency, this.rates.table());
    this.receivedText.set(converted ? moneyInputValue(converted, this.i18n.locale()) : '');
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const from = this.from();
    const target = this.targetEnvelope();
    const amount = parseMoney(this.amountText(), this.i18n.locale());
    const received = this.crossCurrency()
      ? parseMoney(this.receivedText(), this.i18n.locale())
      : amount;
    this.invalid.set(amount === null || received === null);
    if (!target || amount === null || received === null) return;

    const note = String(data.get('note') ?? '').trim();
    const ok = await this.action.run(
      () =>
        this.ledger.transfer({
          id: crypto.randomUUID(),
          fromEnvelopeId: from.id,
          toEnvelopeId: target.id,
          amountFrom: amount,
          currencyFrom: from.currency,
          amountTo: received,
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
