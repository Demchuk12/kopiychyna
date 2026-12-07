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

export type EnvelopeDraft = Omit<Envelope, 'archived' | 'sort'> & { sort?: number };

export type LedgerStatus = 'idle' | 'loading' | 'ready' | 'error';
