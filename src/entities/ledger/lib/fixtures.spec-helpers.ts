import type { EnvelopeWithBalance, Expense, Income } from '../model/ledger.types';

export const RATES = { UAH: 1, USD: 40, EUR: 45 };

export function envelope(
  id: string,
  overrides: Partial<EnvelopeWithBalance> = {},
): EnvelopeWithBalance {
  return {
    id,
    name: id,
    kind: 'spending',
    currency: 'UAH',
    icon: 'tag',
    color: null,
    targetAmount: null,
    targetDate: null,
    sort: 0,
    archived: false,
    balance: 0,
    ...overrides,
  };
}

export function expense(envelopeId: string, amount: number, spentOn: string): Expense {
  return {
    id: `${envelopeId}-${spentOn}-${amount}`,
    envelopeId,
    amount,
    spentOn,
    accountId: null,
    note: null,
    createdBy: null,
    createdAt: `${spentOn}T12:00:00Z`,
  };
}

export function income(id: string, amount: number, receivedOn: string, currency = 'UAH'): Income {
  return {
    id,
    amount,
    currency,
    receivedOn,
    source: 'Salary',
    accountId: null,
    note: null,
    createdBy: null,
    createdAt: `${receivedOn}T09:00:00Z`,
  };
}
