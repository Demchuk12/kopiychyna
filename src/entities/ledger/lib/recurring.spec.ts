import type { RecurringPayment } from '../model/ledger.types';
import { duePayments } from './recurring';

function payment(name: string, nextDue: string, archived = false): RecurringPayment {
  return {
    id: name,
    kind: 'expense',
    name,
    amount: 100,
    currency: 'UAH',
    envelopeId: 'home',
    accountId: null,
    frequency: 'monthly',
    startsOn: nextDue,
    nextDue,
    archived,
  };
}

describe('duePayments', () => {
  const payments = [
    payment('Gym', '2026-12-12'),
    payment('Rent', '2026-12-08'),
    payment('Internet', '2026-12-01'),
    payment('Phone', '2026-12-11'),
    payment('Old', '2026-11-01', true),
  ];

  it('lists overdue, today’s and soon-due payments, earliest first', () => {
    expect(
      duePayments(payments, '2026-12-08').map((d) => [d.payment.name, d.status, d.days]),
    ).toEqual([
      ['Internet', 'overdue', -7],
      ['Rent', 'today', 0],
      ['Phone', 'soon', 3],
    ]);
  });

  it('looks as far ahead as asked', () => {
    expect(duePayments(payments, '2026-12-08', 0).map((d) => d.payment.name)).toEqual([
      'Internet',
      'Rent',
    ]);
  });
});
