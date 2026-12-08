// What the assistant may suggest writing. Nothing here writes: a proposal goes back to the app,
// which shows it as a card and saves it through its usual code only when the person confirms.
import type { Budget } from './budget.ts';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

export type Proposal =
  | {
      id: string;
      kind: 'expense';
      envelopeId: string;
      envelope: string;
      accountId: string | null;
      account: string | null;
      amount: number;
      currency: string;
      date: string;
      note: string | null;
    }
  | {
      id: string;
      kind: 'income';
      amount: number;
      currency: string;
      source: string;
      accountId: string | null;
      account: string | null;
      date: string;
      note: string | null;
    }
  | {
      id: string;
      kind: 'distribution';
      incomeId: string;
      income: string;
      currency: string;
      lines: { envelopeId: string; envelope: string; currency: string; amount: number }[];
    };

/** A mistake the model can fix: it goes back to the model, not to the person. */
export class Rejected extends Error {}

/** Major units from the model (80, 80.5) into minor units; anything else is refused. */
function minor(value: unknown, what = 'amount'): number {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : Number(value);
  if (!Number.isFinite(n) || n <= 0 || n >= 1e10) throw new Rejected(`${what} must be a positive number`);
  return Math.round(n * 100);
}

function day(value: unknown, today: string): string {
  if (value === undefined || value === null || value === '') return today;
  const text = String(value);
  if (!DATE.test(text)) throw new Rejected('date must be YYYY-MM-DD');
  return text;
}

function note(value: unknown, max = 200): string | null {
  const text = String(value ?? '').trim();
  return text ? text.slice(0, max) : null;
}

export async function propose(
  budget: Budget,
  name: string,
  args: Record<string, unknown>,
  today: string,
): Promise<Proposal> {
  const names = await budget.lookups();
  const activeAccount = (id: unknown) => {
    if (!id) return null;
    const account = names.accounts.get(String(id));
    if (!account || account['archived_at']) throw new Rejected('unknown account_id');
    return account;
  };

  if (name === 'propose_expense') {
    const envelope = names.envelopes.get(String(args['envelope_id'] ?? ''));
    if (!envelope || envelope['archived_at']) throw new Rejected('unknown envelope_id');
    const account = activeAccount(args['account_id']);
    if (account && account['currency'] !== envelope['currency']) {
      throw new Rejected(`the account is in ${account['currency']}, the envelope in ${envelope['currency']}`);
    }
    return {
      id: crypto.randomUUID(),
      kind: 'expense',
      envelopeId: String(envelope['id']),
      envelope: String(envelope['name']),
      accountId: account ? String(account['id']) : null,
      account: account ? String(account['name']) : null,
      amount: minor(args['amount']),
      currency: String(envelope['currency']),
      date: day(args['date'], today),
      note: note(args['note']),
    };
  }

  if (name === 'propose_income') {
    const account = activeAccount(args['account_id']);
    const currency = String(args['currency'] ?? account?.['currency'] ?? '').toUpperCase();
    if (!CURRENCY.test(currency)) throw new Rejected('currency must be an ISO code such as UAH');
    if (account && account['currency'] !== currency) {
      throw new Rejected(`the account is in ${account['currency']}`);
    }
    const source = note(args['source'], 60);
    if (!source) throw new Rejected('source is required');
    return {
      id: crypto.randomUUID(),
      kind: 'income',
      amount: minor(args['amount']),
      currency,
      source,
      accountId: account ? String(account['id']) : null,
      account: account ? String(account['name']) : null,
      date: day(args['date'], today),
      note: note(args['note']),
    };
  }

  if (name === 'propose_distribution') {
    const state = await budget.state();
    const open = (state['undistributed_incomes'] as Record<string, unknown>[]).find(
      (i) => i['id'] === args['income_id'],
    );
    if (!open) throw new Rejected('unknown income_id, or nothing is left to distribute from it');
    const raw = Array.isArray(args['lines']) ? (args['lines'] as Record<string, unknown>[]) : [];
    if (raw.length === 0) throw new Rejected('lines must not be empty');
    const lines = raw.map((line) => {
      const envelope = names.envelopes.get(String(line['envelope_id'] ?? ''));
      if (!envelope || envelope['archived_at']) throw new Rejected('unknown envelope_id in lines');
      return {
        envelopeId: String(envelope['id']),
        envelope: String(envelope['name']),
        currency: String(envelope['currency']),
        amount: minor(line['amount'], 'line amount'),
      };
    });
    const total = lines.reduce((sum, line) => sum + line.amount, 0);
    const left = Math.round(Number(open['left_to_distribute']) * 100);
    if (total > left) {
      throw new Rejected(`the lines add up to ${total / 100}, but only ${left / 100} is left`);
    }
    return {
      id: crypto.randomUUID(),
      kind: 'distribution',
      incomeId: String(open['id']),
      income: String(open['source'] ?? ''),
      currency: String(open['currency']),
      lines,
    };
  }

  throw new Rejected(`unknown tool ${name}`);
}
