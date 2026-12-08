// What the assistant can read: the caller's own budget, through their own session, so row level
// security decides what it sees exactly as it does in the app. Sums are computed here, never left
// to the model.
import type { SupabaseClient } from '@supabase/supabase-js';

type Row = Record<string, unknown>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Minor units as a decimal number of major units: 12345 → 123.45. */
const major = (minor: unknown) => Math.round(Number(minor ?? 0)) / 100;

function rows(result: { data: unknown; error: { message: string } | null }): Row[] {
  if (result.error) throw new Error(result.error.message);
  return (result.data ?? []) as Row[];
}

export interface Names {
  envelopes: Map<string, Row>;
  accounts: Map<string, Row>;
  members: Map<string, string>;
}

export class Budget {
  private names: Names | null = null;

  constructor(
    private readonly db: SupabaseClient,
    readonly userId: string,
    readonly today: string,
  ) {}

  async household(): Promise<Row> {
    const [members, households] = await Promise.all([
      this.db.from('household_members').select('user_id, display_name, household_id'),
      this.db.from('households').select('id, name, base_currency'),
    ]);
    const household = rows(households)[0];
    if (!household) throw new Error('not_member');
    return { ...household, members: rows(members) };
  }

  async lookups(): Promise<Names> {
    if (this.names) return this.names;
    const [envelopes, accounts, members] = await Promise.all([
      this.db.from('envelopes').select('id, name, kind, currency, archived_at'),
      this.db.from('accounts').select('id, name, kind, currency, archived_at'),
      this.db.from('household_members').select('user_id, display_name'),
    ]);
    this.names = {
      envelopes: new Map(rows(envelopes).map((e) => [String(e['id']), e])),
      accounts: new Map(rows(accounts).map((a) => [String(a['id']), a])),
      members: new Map(rows(members).map((m) => [String(m['user_id']), String(m['display_name'])])),
    };
    return this.names;
  }

  /** Everything needed to answer "where do we stand": envelopes, accounts, money to distribute. */
  async state(): Promise<Row> {
    const db = this.db;
    const [household, envelopes, balances, accounts, accountBalances, open, templates] =
      await Promise.all([
        this.household(),
        db.from('envelopes').select('*').is('archived_at', null).order('sort'),
        db.from('envelope_balances').select('envelope_id, balance'),
        db.from('accounts').select('*').is('archived_at', null).order('sort'),
        db.from('account_balances').select('account_id, balance'),
        db.from('income_balances').select('income_id, currency, amount, remaining').gt('remaining', 0),
        db
          .from('distribution_templates')
          .select('id, name, template_items (envelope_id, percent, fixed_amount, sort)'),
      ]);
    const balance = new Map(rows(balances).map((b) => [b['envelope_id'], b['balance']]));
    const accountBalance = new Map(rows(accountBalances).map((b) => [b['account_id'], b['balance']]));
    const openRows = rows(open);
    const incomes = openRows.length
      ? rows(
          await db
            .from('incomes')
            .select('id, source, received_on')
            .in(
              'id',
              openRows.map((r) => r['income_id']),
            ),
        )
      : [];
    const members = new Map(
      (household['members'] as Row[]).map((m) => [m['user_id'], m['display_name']]),
    );
    const envelopeName = new Map(rows(envelopes).map((e) => [e['id'], e['name']]));

    return {
      today: this.today,
      household: household['name'],
      base_currency: household['base_currency'],
      you: members.get(this.userId) ?? null,
      members: [...members.values()],
      envelopes: rows(envelopes).map((e) => ({
        id: e['id'],
        name: e['name'],
        purpose: e['kind'] === 'saving' ? 'savings' : 'spending',
        currency: e['currency'],
        balance: major(balance.get(e['id'])),
        goal: e['target_amount'] ? major(e['target_amount']) : null,
        goal_date: e['target_date'] ?? null,
      })),
      accounts: rows(accounts).map((a) => ({
        id: a['id'],
        name: a['name'],
        type: a['kind'],
        currency: a['currency'],
        balance: major(accountBalance.get(a['id']) ?? a['opening_balance']),
        credit_limit: a['credit_limit'] ? major(a['credit_limit']) : null,
        owner: a['owner_id'] ? (members.get(a['owner_id']) ?? null) : 'shared',
      })),
      undistributed_incomes: openRows.map((r) => {
        const income = incomes.find((i) => i['id'] === r['income_id']);
        return {
          id: r['income_id'],
          source: income?.['source'] ?? null,
          received_on: income?.['received_on'] ?? null,
          currency: r['currency'],
          amount: major(r['amount']),
          left_to_distribute: major(r['remaining']),
        };
      }),
      distribution_templates: rows(templates).map((t) => ({
        name: t['name'],
        items: ((t['template_items'] as Row[]) ?? [])
          .sort((a, b) => Number(a['sort']) - Number(b['sort']))
          .map((item) => ({
            envelope: envelopeName.get(item['envelope_id']) ?? null,
            envelope_id: item['envelope_id'],
            percent: item['percent'] === null ? null : Number(item['percent']),
            fixed_amount: item['fixed_amount'] ? major(item['fixed_amount']) : null,
          })),
      })),
    };
  }

  /** Totals for a period: spending by envelope and income by source, per currency. */
  async summary(from: string, to: string): Promise<Row> {
    checkPeriod(from, to);
    const names = await this.lookups();
    const [expenses, incomes] = await Promise.all([
      this.db.from('expenses').select('envelope_id, amount').gte('spent_on', from).lte('spent_on', to),
      this.db.from('incomes').select('source, amount, currency').gte('received_on', from).lte('received_on', to),
    ]);
    const spending = new Map<string, { envelope: string; currency: string; total: number; count: number }>();
    for (const x of rows(expenses)) {
      const envelope = names.envelopes.get(String(x['envelope_id']));
      const key = String(x['envelope_id']);
      const entry = spending.get(key) ?? {
        envelope: String(envelope?.['name'] ?? '?'),
        currency: String(envelope?.['currency'] ?? '?'),
        total: 0,
        count: 0,
      };
      entry.total += Number(x['amount']);
      entry.count += 1;
      spending.set(key, entry);
    }
    const income = new Map<string, { source: string; currency: string; total: number; count: number }>();
    for (const i of rows(incomes)) {
      const key = `${String(i['source']).trim().toLowerCase()}|${i['currency']}`;
      const entry = income.get(key) ?? {
        source: String(i['source']),
        currency: String(i['currency']),
        total: 0,
        count: 0,
      };
      entry.total += Number(i['amount']);
      entry.count += 1;
      income.set(key, entry);
    }
    const totals = (list: { currency: string; total: number }[]) => {
      const sums = new Map<string, number>();
      for (const e of list) sums.set(e.currency, (sums.get(e.currency) ?? 0) + e.total);
      return [...sums].map(([currency, total]) => ({ currency, total: major(total) }));
    };
    const spent = [...spending.values()].sort((a, b) => b.total - a.total);
    const earned = [...income.values()].sort((a, b) => b.total - a.total);
    return {
      from,
      to,
      spending_by_envelope: spent.map((e) => ({ ...e, total: major(e.total) })),
      spending_total: totals(spent),
      income_by_source: earned.map((e) => ({ ...e, total: major(e.total) })),
      income_total: totals(earned),
    };
  }

  /** Individual entries, newest first. */
  async entries(args: Row): Promise<Row> {
    const from = String(args['from'] ?? '');
    const to = String(args['to'] ?? '');
    checkPeriod(from, to);
    const type = String(args['type'] ?? 'all');
    const limit = Math.min(Math.max(Number(args['limit'] ?? 50), 1), 100);
    const envelopeId = args['envelope_id'] ? String(args['envelope_id']) : null;
    const names = await this.lookups();
    const author = (id: unknown) => (id ? (names.members.get(String(id)) ?? null) : null);
    const account = (id: unknown) => (id ? (names.accounts.get(String(id))?.['name'] ?? null) : null);
    const list: Row[] = [];

    if (type !== 'income') {
      let query = this.db
        .from('expenses')
        .select('spent_on, amount, envelope_id, account_id, note, created_by')
        .gte('spent_on', from)
        .lte('spent_on', to)
        .order('spent_on', { ascending: false })
        .limit(limit);
      if (envelopeId) query = query.eq('envelope_id', envelopeId);
      for (const x of rows(await query)) {
        const envelope = names.envelopes.get(String(x['envelope_id']));
        list.push({
          type: 'expense',
          date: x['spent_on'],
          amount: major(x['amount']),
          currency: envelope?.['currency'] ?? null,
          envelope: envelope?.['name'] ?? null,
          account: account(x['account_id']),
          note: x['note'],
          by: author(x['created_by']),
        });
      }
    }
    if (type !== 'expense' && !envelopeId) {
      const result = await this.db
        .from('incomes')
        .select('received_on, amount, currency, source, account_id, note, created_by')
        .gte('received_on', from)
        .lte('received_on', to)
        .order('received_on', { ascending: false })
        .limit(limit);
      for (const i of rows(result)) {
        list.push({
          type: 'income',
          date: i['received_on'],
          amount: major(i['amount']),
          currency: i['currency'],
          source: i['source'],
          account: account(i['account_id']),
          note: i['note'],
          by: author(i['created_by']),
        });
      }
    }
    list.sort((a, b) => String(b['date']).localeCompare(String(a['date'])));
    return { from, to, entries: list.slice(0, limit), truncated: list.length > limit };
  }
}

function checkPeriod(from: string, to: string): void {
  if (!DATE.test(from) || !DATE.test(to) || from > to) {
    throw new Error('Dates must be YYYY-MM-DD and from <= to.');
  }
}
