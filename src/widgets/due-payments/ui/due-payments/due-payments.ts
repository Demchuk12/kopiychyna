import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, duePayments, type DuePayment, type RecurringPayment } from '@entities/ledger';
import { RecordPaymentDialog, SkipPaymentButton } from '@features/settle-recurring';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { MESSAGES } from '../../i18n/messages';

/** Recurring payments that are due, each to record or skip. Renders nothing when none are. */
@Component({
  selector: 'kp-due-payments',
  imports: [RecordPaymentDialog, RouterLink, SkipPaymentButton, VdButton, VD_CARD],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './due-payments.scss',
  templateUrl: './due-payments.html',
})
export class DuePaymentsCard {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  protected readonly money = injectMoneyFormat();

  protected readonly due = computed(() => duePayments(this.ledger.recurring(), localDate()));
  protected readonly recording = signal(false);
  protected readonly chosen = signal<RecurringPayment | null>(null);

  protected when(item: DuePayment): string {
    const t = this.t();
    if (item.status === 'overdue') return t.overdue(-item.days);
    if (item.days === 0) return t.today;
    if (item.days === 1) return t.tomorrow;
    return t.soon(item.days);
  }

  protected where(payment: RecurringPayment): string {
    if (payment.kind === 'income') return this.t().income;
    return this.ledger.envelope(payment.envelopeId ?? '')?.name ?? '';
  }

  protected record(payment: RecurringPayment): void {
    this.chosen.set(payment);
    this.recording.set(true);
  }
}
