import type { SupabaseClient } from '@supabase/supabase-js';
import { leaveDemo } from '@shared/lib';
import { HOUSEHOLD_ID, USER_ID, type Row, type Tables } from './demo-books';

interface Answer {
  data: unknown;
  error: { code: string; message: string } | null;
}
type Values = Record<string, unknown>;

/** A rule the database would have raised, by the same short code. */
class RuleError extends Error {}

const sum = (rows: readonly Row[], column: string): number =>
  rows.reduce((total, row) => total + (row[column] as number), 0);

/** What a new row has when the insert leaves it out, as the migrations declare it. */
const DEFAULTS: Record<string, Values> = {
  envelopes: { sort: 0, archived_at: null },
  accounts: { sort: 0, archived_at: null },
  allocations: { income_id: null, from_envelope_id: null, note: null },
  recurring_payments: { archived_at: null },
};

/** Rows that go with a deleted one: table → [table, column] pointing at it. */
const CASCADES: Record<string, [string, string][]> = {
  incomes: [['allocations', 'income_id']],
  distribution_templates: [['template_items', 'template_id']],
};

/** `private.next_due` of the migrations: the anchor's day repeats, cut to the month's length. */
export function nextDue(anchor: string, frequency: string, due: string): string {
  const [year, month, day] = due.split('-').map(Number);
  const [, anchorMonth, anchorDay] = anchor.split('-').map(Number);
  const iso = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  const cut = (y: number, m: number) =>
    iso(y, m, Math.min(anchorDay, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()));
  if (frequency === 'weekly') return iso(year, month - 1, day + 7);
  return frequency === 'monthly' ? cut(year, month) : cut(year + 1, anchorMonth - 1);
}

/** The household's tables in memory, with the rules the interface relies on. */
class DemoDatabase {
  constructor(private readonly tables: Tables) {}

  private rows(table: string): Row[] {
    return (this.tables[table] ??= []);
  }

  private where(table: string, column: string, value: unknown): Row[] {
    return this.rows(table).filter((row) => row[column] === value);
  }

  read(table: string): readonly Values[] {
    switch (table) {
      case 'envelope_balances':
        return this.rows('envelopes').map(({ id }) => ({
          envelope_id: id,
          balance:
            sum(this.where('allocations', 'to_envelope_id', id), 'amount_to') -
            sum(this.where('allocations', 'from_envelope_id', id), 'amount_from') -
            sum(this.where('expenses', 'envelope_id', id), 'amount'),
        }));
      case 'income_balances':
        return this.rows('incomes').map((income) => ({
          income_id: income.id,
          remaining: (income['amount'] as number) - this.allocated(income.id),
        }));
      case 'account_balances':
        return this.rows('accounts').map(({ id, opening_balance }) => ({
          account_id: id,
          balance:
            (opening_balance as number) +
            sum(this.where('incomes', 'account_id', id), 'amount') -
            sum(this.where('expenses', 'account_id', id), 'amount') +
            sum(this.where('account_transfers', 'to_account_id', id), 'amount_to') -
            sum(this.where('account_transfers', 'from_account_id', id), 'amount_from'),
        }));
      case 'distribution_templates':
        return this.rows(table).map((template) => ({
          ...template,
          template_items: this.where('template_items', 'template_id', template.id),
        }));
      default:
        return this.rows(table);
    }
  }

  private allocated(incomeId: string): number {
    return sum(this.where('allocations', 'income_id', incomeId), 'amount_from');
  }

  insert(table: string, values: readonly Values[]): void {
    if (table === 'allocations') {
      const asked = new Map<string, number>();
      for (const value of values) {
        const income = value['income_id'] as string | undefined;
        if (income) asked.set(income, (asked.get(income) ?? 0) + (value['amount_from'] as number));
      }
      for (const [id, amount] of asked) {
        const income = this.where('incomes', 'id', id)[0];
        if (this.allocated(id) + amount > (income?.['amount'] as number)) {
          throw new RuleError('over_allocated');
        }
      }
    }
    for (const value of values) {
      this.rows(table).push({
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        ...DEFAULTS[table],
        ...(table === 'recurring_payments' ? { next_due: value['starts_on'] } : {}),
        ...value,
      });
    }
  }

  update(table: string, rows: readonly Row[], changes: Values): void {
    for (const row of rows) {
      const next = { ...row, ...changes };
      if (next['currency'] !== row['currency'] && this.hasMoney(row.id)) {
        throw new RuleError('currency_locked');
      }
      if (table === 'incomes' && (next['amount'] as number) < this.allocated(row.id)) {
        throw new RuleError('over_allocated');
      }
      if (
        table === 'recurring_payments' &&
        (next['starts_on'] !== row['starts_on'] || next['frequency'] !== row['frequency'])
      ) {
        next['next_due'] = next['starts_on'];
      }
      Object.assign(row, next);
    }
  }

  /** Whether any entry points at this envelope, account or income. */
  private hasMoney(id: string): boolean {
    return ['allocations', 'expenses', 'incomes', 'account_transfers'].some((table) =>
      this.rows(table).some((row) => row.id !== id && Object.values(row).includes(id)),
    );
  }

  upsert(table: string, value: Values): void {
    const existing = this.where(table, 'id', value['id']);
    if (existing.length > 0) this.update(table, existing, value);
    else this.insert(table, [value]);
  }

  delete(table: string, rows: readonly Row[]): void {
    this.tables[table] = this.rows(table).filter((row) => !rows.includes(row));
    for (const [child, column] of CASCADES[table] ?? []) {
      const ids = rows.map((row) => row.id);
      this.tables[child] = this.rows(child).filter((row) => !ids.includes(row[column] as string));
    }
  }

  call(name: string, args: Values): void {
    if (name !== 'record_recurring' && name !== 'skip_recurring') {
      throw new RuleError('demo_unavailable');
    }
    const payment = this.where('recurring_payments', 'id', args['p_id'])[0];
    if (!payment) throw new RuleError('not_found');
    if (payment['next_due'] !== args['p_due']) throw new RuleError('already_settled');
    if (name === 'record_recurring') {
      const entry = {
        id: args['p_entry_id'],
        household_id: HOUSEHOLD_ID,
        amount: args['p_amount'],
        account_id: args['p_account_id'],
        created_by: USER_ID,
      };
      if (payment['kind'] === 'expense') {
        const { envelope_id, name: note } = payment;
        this.insert('expenses', [{ ...entry, envelope_id, note, spent_on: args['p_on'] }]);
      } else {
        const { currency, name: source } = payment;
        this.insert('incomes', [
          { ...entry, currency, source, note: null, received_on: args['p_on'] },
        ]);
      }
    }
    payment['next_due'] = nextDue(
      payment['starts_on'] as string,
      payment['frequency'] as string,
      payment['next_due'] as string,
    );
  }
}

/** Runs like a Supabase request: a broken rule comes back as an error, never as a throw. */
function answer(work: () => unknown): Answer {
  try {
    // Copies, so that nothing outside can change the tables.
    return { data: structuredClone(work() ?? null), error: null };
  } catch (error) {
    if (error instanceof RuleError) {
      return { data: null, error: { code: 'P0001', message: error.message } };
    }
    throw error;
  }
}

/** The part of Supabase's query builder that the app uses. */
class DemoQuery implements PromiseLike<Answer> {
  private readonly filters: ((row: Values) => boolean)[] = [];
  private readonly orders: { column: string; sign: number }[] = [];
  private work: (() => void) | null = null;
  private single = false;

  constructor(
    private readonly db: DemoDatabase,
    private readonly table: string,
  ) {}

  select(): this {
    return this;
  }
  insert(values: Values | readonly Values[]): this {
    this.work = () => this.db.insert(this.table, [values].flat() as Values[]);
    return this;
  }
  upsert(value: Values): this {
    this.work = () => this.db.upsert(this.table, value);
    return this;
  }
  update(changes: Values): this {
    this.work = () => this.db.update(this.table, this.matching() as Row[], changes);
    return this;
  }
  delete(): this {
    this.work = () => this.db.delete(this.table, this.matching() as Row[]);
    return this;
  }
  eq(column: string, value: unknown): this {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  gt(column: string, value: number): this {
    this.filters.push((row) => (row[column] as number) > value);
    return this;
  }
  gte(column: string, value: string): this {
    this.filters.push((row) => (row[column] as string) >= value);
    return this;
  }
  in(column: string, values: readonly unknown[]): this {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }
  order(column: string, { ascending = true } = {}): this {
    this.orders.push({ column, sign: ascending ? 1 : -1 });
    return this;
  }
  maybeSingle(): this {
    this.single = true;
    return this;
  }

  private matching(): Values[] {
    return this.db.read(this.table).filter((row) => this.filters.every((filter) => filter(row)));
  }

  private result(): unknown {
    if (this.work) return this.work();
    const rows = this.matching().sort((a, b) => {
      for (const { column, sign } of this.orders) {
        const [x, y] = [a[column] as string | number, b[column] as string | number];
        if (x !== y) return x < y ? -sign : sign;
      }
      return 0;
    });
    return this.single ? rows[0] : rows;
  }

  then<R1 = Answer, R2 = never>(
    done?: ((value: Answer) => R1 | PromiseLike<R1>) | null,
    failed?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return Promise.resolve()
      .then(() => answer(() => this.result()))
      .then(done, failed);
  }
}

/**
 * Stands in for Supabase in the demo: the same calls answered from memory. Only what the app
 * calls is here, so a new kind of query has to be added to it as well.
 */
export function createDemoClient(tables: Tables): SupabaseClient {
  const db = new DemoDatabase(tables);
  const channel = (name: string) => {
    const self = { topic: `realtime:${name}`, on: () => self, subscribe: () => self };
    return self;
  };
  const client = {
    from: (table: string) => new DemoQuery(db, table),
    rpc: async (name: string, args: Values = {}) => answer(() => db.call(name, args)),
    channel,
    removeChannel: async () => 'ok',
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: USER_ID, user_metadata: {} } } },
        error: null,
      }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      signOut: async () => {
        leaveDemo();
        return { error: null };
      },
    },
    functions: {
      // The assistant and notifications need the server; both read the code from the response.
      invoke: async () => ({
        data: null,
        error: { context: Response.json({ code: 'demo_unavailable' }) },
      }),
    },
  };
  return client as unknown as SupabaseClient;
}
