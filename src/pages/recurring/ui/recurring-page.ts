import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Ledger, type RecurringPayment } from '@entities/ledger';
import { RecurringDialog } from '@features/edit-recurring';
import { I18n, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../i18n/messages';

/** Every recurring payment with its schedule; the overview reminds of the ones due. */
@Component({
  selector: 'kp-recurring-page',
  imports: [RecurringDialog, VdButton, VD_CARD, VD_EMPTY_STATE, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recurring-page.scss',
  templateUrl: './recurring-page.html',
})
export class RecurringPage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly i18n = inject(I18n);
  protected readonly money = injectMoneyFormat();

  protected readonly payments = computed(() => this.ledger.recurring().filter((p) => !p.archived));
  protected readonly editing = signal(false);
  protected readonly chosen = signal<RecurringPayment | null>(null);

  private readonly days = computed(
    () => new Intl.DateTimeFormat(this.i18n.tag(), { day: 'numeric', month: 'long' }),
  );

  protected where(payment: RecurringPayment): string {
    if (payment.kind === 'income') return this.t().income;
    return this.ledger.envelope(payment.envelopeId ?? '')?.name ?? '';
  }

  protected next(payment: RecurringPayment): string {
    return this.t().next(this.days().format(new Date(`${payment.nextDue}T12:00:00`)));
  }

  protected add(): void {
    this.chosen.set(null);
    this.editing.set(true);
  }

  protected edit(payment: RecurringPayment): void {
    this.chosen.set(payment);
    this.editing.set(true);
  }
}
