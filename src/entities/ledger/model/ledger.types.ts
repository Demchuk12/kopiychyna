export type EnvelopeKind = 'spending' | 'saving';

export interface Envelope {
  id: string;
  name: string;
  kind: EnvelopeKind;
  currency: string;
  icon: string;
  /** Hue 0–359, or null for the app's accent. */
  color: number | null;
  /** Minor units, for a saving goal. */
  targetAmount: number | null;
  targetDate: string | null;
  sort: number;
  archived: boolean;
}

export interface EnvelopeWithBalance extends Envelope {
  balance: number;
}

export interface Income {
  id: string;
  amount: number;
  currency: string;
  receivedOn: string;
  source: string;
  /** The account the money landed on, if the household keeps accounts. */
  accountId: string | null;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

/** Money entering an envelope: from an income, or from another envelope. */
export interface Allocation {
  id: string;
  incomeId: string | null;
  fromEnvelopeId: string | null;
  toEnvelopeId: string;
  amountFrom: number;
  currencyFrom: string;
  amountTo: number;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface Expense {
  id: string;
  envelopeId: string;
  amount: number;
  spentOn: string;
  /** The account it was paid from, if the household keeps accounts. */
  accountId: string | null;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

/** A share of an income (percent) or a fixed sum in the household's base currency. */
export interface TemplateItem {
  envelopeId: string;
  percent: number | null;
  fixedAmount: number | null;
}

export interface Template {
  id: string;
  name: string;
  items: TemplateItem[];
}

/** One line of a distribution: what an income gives an envelope. */
export interface DistributionLine {
  envelopeId: string;
  /** In the income's currency. */
  amountFrom: number;
  /** In the envelope's currency; equals amountFrom when the currencies match. */
  amountTo: number;
}

/** One allocation backed by a specific income. */
export interface IncomeAllocationLine extends DistributionLine {
  incomeId: string;
}

export type AccountKind = 'cash' | 'debit' | 'credit' | 'deposit';

/** Where money actually lies: cash, a card, a deposit. Envelopes say what it is for. */
export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  currency: string;
  /** The member it belongs to, or null when it is both partners'. */
  ownerId: string | null;
  last4: string | null;
  /** Credit cards only, minor units. */
  creditLimit: number | null;
  /** The balance when the account was added, minor units; negative for a debt. */
  openingBalance: number;
  sort: number;
  archived: boolean;
}

export interface AccountWithBalance extends Account {
  balance: number;
}

/** Money moved between two accounts; across currencies it keeps both sides of the exchange. */
export interface AccountTransfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amountFrom: number;
  /** In the receiving account's currency; equals amountFrom when the currencies match. */
  amountTo: number;
  transferredOn: string;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

export type RecurringKind = 'expense' | 'income';
export type Frequency = 'weekly' | 'monthly' | 'yearly';

/** A payment that repeats: the app reminds on its due day and records it when confirmed. */
export interface RecurringPayment {
  id: string;
  kind: RecurringKind;
  /** The expense's note or the income's source. */
  name: string;
  /** The usual sum, minor units of `currency`. */
  amount: number;
  currency: string;
  /** Expenses only. */
  envelopeId: string | null;
  accountId: string | null;
  frequency: Frequency;
  /** The schedule's first date: its weekday or day of month repeats. */
  startsOn: string;
  /** The next occurrence not yet recorded or skipped. */
  nextDue: string;
  archived: boolean;
}

export type RecurringDraft = Omit<RecurringPayment, 'nextDue' | 'archived'>;

export type AccountDraft = Omit<Account, 'archived' | 'sort'> & { sort?: number };

export type EnvelopeDraft = Omit<Envelope, 'archived' | 'sort'> & { sort?: number };

export type LedgerStatus = 'idle' | 'loading' | 'ready' | 'error';
