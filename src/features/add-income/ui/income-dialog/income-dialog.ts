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
import { Ledger } from '@entities/ledger';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import { I18n, injectMessages, injectMoneyFormat, parseMoney } from '@shared/i18n';
import { clearFields, CURRENCIES, localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

/** Records money that came in, then goes straight to distributing it. */
@Component({
  selector: 'kp-income-dialog',
  imports: [VdButton, VD_DIALOG, VdField, VdInput, VdSelect, VdOption],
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
  protected readonly today = signal(localDate());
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
        this.today.set(localDate());
        this.amountError.set(false);
      });
    });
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
    const ok = await this.action.run(
      () =>
        this.ledger.addIncome({
          id,
          amount,
          currency: this.currency(),
          receivedOn: String(data.get('date') || localDate()),
          source: String(data.get('source') ?? '').trim(),
          note: note || null,
        }),
      { errorTitle: this.t().failed },
    );
    if (!ok) return;
    this.toaster.success(this.t().saved(this.money(amount, this.currency())));
    clearFields(form, ['amount', 'source', 'note']);
    this.open.set(false);
    await this.router.navigate(['/incomes', id]);
  }
}
