import { daysBetween } from '@shared/lib';
import type { RecurringPayment } from '../model/ledger.types';

export type DueStatus = 'overdue' | 'today' | 'soon';

export interface DuePayment {
  payment: RecurringPayment;
  status: DueStatus;
  /** Days from today to the due date; negative when overdue. */
  days: number;
}

/** How many days ahead a payment is announced. */
export const DUE_SOON_DAYS = 3;

/**
 * Payments waiting to be recorded or skipped: overdue ones, today's, and those due within
 * `soonDays`, earliest first. Archived payments never come due.
 */
export function duePayments(
  payments: readonly RecurringPayment[],
  today: string,
  soonDays = DUE_SOON_DAYS,
): DuePayment[] {
  return payments
    .filter((p) => !p.archived)
    .map((payment) => {
      const days = daysBetween(today, payment.nextDue);
      const status: DueStatus = days < 0 ? 'overdue' : days === 0 ? 'today' : 'soon';
      return { payment, status, days };
    })
    .filter((due) => due.days <= soonDays)
    .sort((a, b) => a.days - b.days || a.payment.name.localeCompare(b.payment.name));
}
