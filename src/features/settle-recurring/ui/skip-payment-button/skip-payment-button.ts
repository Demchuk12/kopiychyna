import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Ledger, type RecurringPayment } from '@entities/ledger';
import { apiAction } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

/** Moves a payment past its current occurrence without recording anything. */
@Component({
  selector: 'kp-skip-payment-button',
  imports: [VdButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skip-payment-button.html',
})
export class SkipPaymentButton {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly toaster = inject(VdToaster);
  private readonly action = apiAction();

  readonly payment = input.required<RecurringPayment>();
  protected readonly busy = this.action.busy;

  protected async skip(): Promise<void> {
    const payment = this.payment();
    const ok = await this.action.run(() => this.ledger.skipRecurring(payment.id, payment.nextDue), {
      errorTitle: this.t().skipFailed,
    });
    if (ok) this.toaster.success(this.t().skipped(payment.name));
  }
}
