import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  type AnimationCallbackEvent,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Ledger,
  duePayments,
  overspentEnvelopes,
  type DuePayment,
  type RecurringPayment,
} from '@entities/ledger';
import { RecordPaymentDialog, SkipPaymentButton } from '@features/settle-recurring';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { collapse, localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { MESSAGES } from '../../i18n/messages';

/**
 * Everything that waits for a person, each with its one step: money to distribute, envelopes in
 * the red, recurring payments to record or skip. Renders nothing when there is nothing to do.
 */
@Component({
  selector: 'kp-attention-list',
  imports: [RecordPaymentDialog, RouterLink, SkipPaymentButton, VdButton, VD_CARD],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './attention-list.scss',
  templateUrl: './attention-list.html',
})
export class AttentionList {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  protected readonly money = injectMoneyFormat();

  protected readonly due = computed(() => duePayments(this.ledger.recurring(), localDate()));
  protected readonly overspent = computed(() => overspentEnvelopes(this.ledger.envelopes()));
  protected readonly unallocated = computed(() =>
    this.ledger
      .unallocated()
      .map((u) => this.money(u.amount, u.currency))
      .join(' · '),
  );
  protected readonly distributeLink = computed(() => {
    const balances = this.ledger.unallocated();
    return balances.length === 1 ? ['/incomes', 'distribute', balances[0].currency] : ['/incomes'];
  });
  protected readonly count = computed(
    () => this.ledger.unallocated().length + this.overspent().length + this.due().length,
  );
  protected readonly recording = signal(false);
  protected readonly chosen = signal<RecurringPayment | null>(null);

  /** A settled row closes up, and the whole list after the last one, so nothing below jumps. */
  protected async collapse(event: AnimationCallbackEvent): Promise<void> {
    await collapse(event.target as HTMLElement);
    event.animationComplete();
  }

  protected name(envelopeId: string): string {
    return this.ledger.envelope(envelopeId)?.name ?? '';
  }

  protected when(item: DuePayment): string {
    const t = this.t();
    if (item.status === 'overdue') return t.overdue(-item.days);
    if (item.days === 0) return t.today;
    if (item.days === 1) return t.tomorrow;
    return t.soon(item.days);
  }

  protected where(payment: RecurringPayment): string {
    if (payment.kind === 'income') return this.t().income;
    return this.name(payment.envelopeId ?? '');
  }

  protected record(payment: RecurringPayment): void {
    this.chosen.set(payment);
    this.recording.set(true);
  }
}
