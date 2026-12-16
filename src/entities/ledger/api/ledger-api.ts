import { Injectable, inject } from '@angular/core';
import { SUPABASE, check, unwrap } from '@shared/api';
import type {
  Account,
  AccountDraft,
  AccountTransfer,
  Allocation,
  DistributionLine,
  Envelope,
  EnvelopeDraft,
  Expense,
  Income,
  RecurringDraft,
  RecurringPayment,
  Template,
  TemplateItem,
} from '../model/ledger.types';

interface EnvelopeRow {
  id: string;
  name: string;
  kind: Envelope['kind'];
  currency: string;
  icon: string;
  color: number | null;
  target_amount: number | null;
  target_date: string | null;
  sort: number;
  archived_at: string | null;
}

interface IncomeRow {
  id: string;
  amount: number;
  currency: string;
  received_on: string;
  source: string;
  account_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

interface AllocationRow {
  id: string;
  income_id: string | null;
  from_envelope_id: string | null;
  to_envelope_id: string;
  amount_from: number;
  currency_from: string;
  amount_to: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

interface ExpenseRow {
  id: string;
  envelope_id: string;
  amount: number;
  spent_on: string;
  account_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

interface AccountRow {
  id: string;
  name: string;
  kind: Account['kind'];
  currency: string;
  owner_id: string | null;
  last4: string | null;
  credit_limit: number | null;
  opening_balance: number;
  sort: number;
  archived_at: string | null;
}

interface AccountTransferRow {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount_from: number;
  amount_to: number;
  transferred_on: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

interface RecurringRow {
  id: string;
  kind: RecurringPayment['kind'];
  name: string;
  amount: number;
  currency: string;
  envelope_id: string | null;
  account_id: string | null;
  frequency: RecurringPayment['frequency'];
  starts_on: string;
  next_due: string;
  archived_at: string | null;
}

interface TemplateRow {
  id: string;
  name: string;
  template_items: {
    envelope_id: string;
    percent: number | null;
    fixed_amount: number | null;
    sort: number;
  }[];
}

const envelopeOf = (row: EnvelopeRow): Envelope => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  currency: row.currency,
  icon: row.icon,
  color: row.color,
  targetAmount: row.target_amount,
  targetDate: row.target_date,
  sort: row.sort,
  archived: row.archived_at !== null,
});

const incomeOf = (row: IncomeRow): Income => ({
  id: row.id,
  amount: row.amount,
  currency: row.currency,
  receivedOn: row.received_on,
  source: row.source,
  accountId: row.account_id,
  note: row.note,
  createdBy: row.created_by,
  createdAt: row.created_at,
});

const allocationOf = (row: AllocationRow): Allocation => ({
  id: row.id,
  incomeId: row.income_id,
  fromEnvelopeId: row.from_envelope_id,
  toEnvelopeId: row.to_envelope_id,
  amountFrom: row.amount_from,
  currencyFrom: row.currency_from,
  amountTo: row.amount_to,
  note: row.note,
  createdBy: row.created_by,
  createdAt: row.created_at,
});

const expenseOf = (row: ExpenseRow): Expense => ({
  id: row.id,
  envelopeId: row.envelope_id,
  amount: row.amount,
  spentOn: row.spent_on,
  accountId: row.account_id,
  note: row.note,
  createdBy: row.created_by,
  createdAt: row.created_at,
});

const accountOf = (row: AccountRow): Account => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  currency: row.currency,
  ownerId: row.owner_id,
  last4: row.last4,
  creditLimit: row.credit_limit === null ? null : Number(row.credit_limit),
  openingBalance: Number(row.opening_balance),
  sort: row.sort,
  archived: row.archived_at !== null,
});

const accountTransferOf = (row: AccountTransferRow): AccountTransfer => ({
  id: row.id,
  fromAccountId: row.from_account_id,
  toAccountId: row.to_account_id,
  amountFrom: Number(row.amount_from),
  amountTo: Number(row.amount_to),
  transferredOn: row.transferred_on,
  note: row.note,
  createdBy: row.created_by,
  createdAt: row.created_at,
});

const recurringOf = (row: RecurringRow): RecurringPayment => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  amount: Number(row.amount),
  currency: row.currency,
  envelopeId: row.envelope_id,
  accountId: row.account_id,
  frequency: row.frequency,
  startsOn: row.starts_on,
  nextDue: row.next_due,
  archived: row.archived_at !== null,
});

const templateOf = (row: TemplateRow): Template => ({
  id: row.id,
  name: row.name,
  items: [...row.template_items]
    .sort((a, b) => a.sort - b.sort)
    .map((item) => ({
      envelopeId: item.envelope_id,
      percent: item.percent === null ? null : Number(item.percent),
      fixedAmount: item.fixed_amount,
    })),
});

export interface LedgerSnapshot {
  envelopes: Envelope[];
  balances: Map<string, number>;
  incomes: Income[];
  remaining: Map<string, number>;
  allocations: Allocation[];
  expenses: Expense[];
  templates: Template[];
  accounts: Account[];
  accountBalances: Map<string, number>;
  accountTransfers: AccountTransfer[];
  recurring: RecurringPayment[];
}

/** Reads and writes the household's books. RLS scopes every query to the caller's household. */
@Injectable({ providedIn: 'root' })
export class LedgerApi {
  private readonly supabase = inject(SUPABASE);

  async load(since: string): Promise<LedgerSnapshot> {
    const db = this.supabase;
    const [
      envelopes,
      balances,
      incomes,
      open,
      allocations,
      expenses,
      templates,
      accounts,
      accountBalances,
      accountTransfers,
      recurring,
    ] = await Promise.all([
      db.from('envelopes').select('*').order('sort').order('created_at'),
      db.from('envelope_balances').select('envelope_id, balance'),
      db
        .from('incomes')
        .select('*')
        .gte('received_on', since)
        .order('received_on', { ascending: false })
        .order('created_at', { ascending: false }),
      db.from('income_balances').select('income_id, remaining').gt('remaining', 0),
      db.from('allocations').select('*').gte('created_at', since).order('created_at'),
      db
        .from('expenses')
        .select('*')
        .gte('spent_on', since)
        .order('spent_on', { ascending: false })
        .order('created_at', { ascending: false }),
      db
        .from('distribution_templates')
        .select('id, name, template_items (envelope_id, percent, fixed_amount, sort)')
        .order('created_at'),
      db.from('accounts').select('*').order('sort').order('created_at'),
      db.from('account_balances').select('account_id, balance'),
      db
        .from('account_transfers')
        .select('*')
        .gte('transferred_on', since)
        .order('transferred_on', { ascending: false })
        .order('created_at', { ascending: false }),
      db.from('recurring_payments').select('*').order('next_due').order('created_at'),
    ]);

    const incomeRows = unwrap<IncomeRow[]>(incomes);
    const openRows = unwrap<{ income_id: string; remaining: number }[]>(open);
    // An income left undistributed stays visible however old it is.
    const missing = openRows
      .map((row) => row.income_id)
      .filter((id) => !incomeRows.some((row) => row.id === id));
    if (missing.length > 0) {
      incomeRows.push(
        ...unwrap<IncomeRow[]>(await db.from('incomes').select('*').in('id', missing)),
      );
    }

    return {
      envelopes: unwrap<EnvelopeRow[]>(envelopes).map(envelopeOf),
      balances: new Map(
        unwrap<{ envelope_id: string; balance: number }[]>(balances).map((row) => [
          row.envelope_id,
          Number(row.balance),
        ]),
      ),
      incomes: incomeRows.map(incomeOf),
      remaining: new Map(openRows.map((row) => [row.income_id, Number(row.remaining)])),
      allocations: unwrap<AllocationRow[]>(allocations).map(allocationOf),
      expenses: unwrap<ExpenseRow[]>(expenses).map(expenseOf),
      templates: unwrap<TemplateRow[]>(templates).map(templateOf),
      accounts: unwrap<AccountRow[]>(accounts).map(accountOf),
      accountBalances: new Map(
        unwrap<{ account_id: string; balance: number }[]>(accountBalances).map((row) => [
          row.account_id,
          Number(row.balance),
        ]),
      ),
      accountTransfers: unwrap<AccountTransferRow[]>(accountTransfers).map(accountTransferOf),
      recurring: unwrap<RecurringRow[]>(recurring).map(recurringOf),
    };
  }

  async saveEnvelope(householdId: string, draft: EnvelopeDraft): Promise<void> {
    check(
      await this.supabase.from('envelopes').upsert({
        id: draft.id,
        household_id: householdId,
        name: draft.name,
        kind: draft.kind,
        currency: draft.currency,
        icon: draft.icon,
        color: draft.color,
        target_amount: draft.targetAmount,
        target_date: draft.targetDate,
        ...(draft.sort === undefined ? {} : { sort: draft.sort }),
      }),
    );
  }

  async addEnvelopes(householdId: string, drafts: readonly EnvelopeDraft[]): Promise<void> {
    check(
      await this.supabase.from('envelopes').insert(
        drafts.map((draft, index) => ({
          id: draft.id,
          household_id: householdId,
          name: draft.name,
          kind: draft.kind,
          currency: draft.currency,
          icon: draft.icon,
          color: draft.color,
          target_amount: draft.targetAmount,
          target_date: draft.targetDate,
          sort: draft.sort ?? index,
        })),
      ),
    );
  }

  async setArchived(id: string, archived: boolean): Promise<void> {
    check(
      await this.supabase
        .from('envelopes')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id),
    );
  }

  async reorder(ids: readonly string[]): Promise<void> {
    await Promise.all(
      ids.map(async (id, sort) =>
        check(await this.supabase.from('envelopes').update({ sort }).eq('id', id)),
      ),
    );
  }

  async addIncome(
    householdId: string,
    income: Omit<Income, 'createdBy' | 'createdAt'>,
    userId: string,
  ): Promise<void> {
    check(
      await this.supabase.from('incomes').insert({
        id: income.id,
        household_id: householdId,
        amount: income.amount,
        currency: income.currency,
        received_on: income.receivedOn,
        source: income.source,
        account_id: income.accountId,
        note: income.note,
        created_by: userId,
      }),
    );
  }

  async updateIncome(income: Omit<Income, 'createdBy' | 'createdAt'>): Promise<void> {
    check(
      await this.supabase
        .from('incomes')
        .update({
          amount: income.amount,
          currency: income.currency,
          received_on: income.receivedOn,
          source: income.source,
          account_id: income.accountId,
          note: income.note,
        })
        .eq('id', income.id),
    );
  }

  async deleteIncome(id: string): Promise<void> {
    check(await this.supabase.from('incomes').delete().eq('id', id));
  }

  /** All lines in one statement: either the whole distribution is saved, or none of it. */
  async distribute(
    householdId: string,
    income: Pick<Income, 'id' | 'currency'>,
    lines: readonly DistributionLine[],
    userId: string,
  ): Promise<void> {
    check(
      await this.supabase.from('allocations').insert(
        lines.map((line) => ({
          id: crypto.randomUUID(),
          household_id: householdId,
          income_id: income.id,
          to_envelope_id: line.envelopeId,
          amount_from: line.amountFrom,
          currency_from: income.currency,
          amount_to: line.amountTo,
          created_by: userId,
        })),
      ),
    );
  }

  async transfer(
    householdId: string,
    transfer: Pick<
      Allocation,
      'id' | 'fromEnvelopeId' | 'toEnvelopeId' | 'amountFrom' | 'currencyFrom' | 'amountTo' | 'note'
    >,
    userId: string,
  ): Promise<void> {
    check(
      await this.supabase.from('allocations').insert({
        id: transfer.id,
        household_id: householdId,
        from_envelope_id: transfer.fromEnvelopeId,
        to_envelope_id: transfer.toEnvelopeId,
        amount_from: transfer.amountFrom,
        currency_from: transfer.currencyFrom,
        amount_to: transfer.amountTo,
        note: transfer.note,
        created_by: userId,
      }),
    );
  }

  async deleteAllocation(id: string): Promise<void> {
    check(await this.supabase.from('allocations').delete().eq('id', id));
  }

  async addExpense(
    householdId: string,
    expense: Omit<Expense, 'createdBy' | 'createdAt'>,
    userId: string,
  ): Promise<void> {
    check(
      await this.supabase.from('expenses').insert({
        id: expense.id,
        household_id: householdId,
        envelope_id: expense.envelopeId,
        amount: expense.amount,
        spent_on: expense.spentOn,
        account_id: expense.accountId,
        note: expense.note,
        created_by: userId,
      }),
    );
  }

  async updateExpense(expense: Omit<Expense, 'createdBy' | 'createdAt'>): Promise<void> {
    check(
      await this.supabase
        .from('expenses')
        .update({
          envelope_id: expense.envelopeId,
          amount: expense.amount,
          spent_on: expense.spentOn,
          account_id: expense.accountId,
          note: expense.note,
        })
        .eq('id', expense.id),
    );
  }

  async deleteExpense(id: string): Promise<void> {
    check(await this.supabase.from('expenses').delete().eq('id', id));
  }

  /** Replaces the template's lines whole: a template is edited as one form. */
  async saveTemplate(householdId: string, template: Template): Promise<void> {
    check(
      await this.supabase
        .from('distribution_templates')
        .upsert({ id: template.id, household_id: householdId, name: template.name }),
    );
    check(await this.supabase.from('template_items').delete().eq('template_id', template.id));
    if (template.items.length === 0) return;
    check(
      await this.supabase.from('template_items').insert(
        template.items.map((item: TemplateItem, sort) => ({
          template_id: template.id,
          envelope_id: item.envelopeId,
          household_id: householdId,
          percent: item.percent,
          fixed_amount: item.fixedAmount,
          sort,
        })),
      ),
    );
  }

  async deleteTemplate(id: string): Promise<void> {
    check(await this.supabase.from('distribution_templates').delete().eq('id', id));
  }

  async saveAccount(householdId: string, draft: AccountDraft): Promise<void> {
    check(
      await this.supabase.from('accounts').upsert({
        id: draft.id,
        household_id: householdId,
        name: draft.name,
        kind: draft.kind,
        currency: draft.currency,
        owner_id: draft.ownerId,
        last4: draft.last4,
        credit_limit: draft.kind === 'credit' ? draft.creditLimit : null,
        opening_balance: draft.openingBalance,
        ...(draft.sort === undefined ? {} : { sort: draft.sort }),
      }),
    );
  }

  async setAccountArchived(id: string, archived: boolean): Promise<void> {
    check(
      await this.supabase
        .from('accounts')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id),
    );
  }

  async moveBetweenAccounts(
    householdId: string,
    transfer: Omit<AccountTransfer, 'createdBy' | 'createdAt'>,
    userId: string,
  ): Promise<void> {
    check(
      await this.supabase.from('account_transfers').insert({
        id: transfer.id,
        household_id: householdId,
        from_account_id: transfer.fromAccountId,
        to_account_id: transfer.toAccountId,
        amount_from: transfer.amountFrom,
        amount_to: transfer.amountTo,
        transferred_on: transfer.transferredOn,
        note: transfer.note,
        created_by: userId,
      }),
    );
  }

  async deleteAccountTransfer(id: string): Promise<void> {
    check(await this.supabase.from('account_transfers').delete().eq('id', id));
  }

  /** The schedule's dates are left to the database: a new schedule starts over at `startsOn`. */
  async saveRecurring(householdId: string, draft: RecurringDraft): Promise<void> {
    check(
      await this.supabase.from('recurring_payments').upsert({
        id: draft.id,
        household_id: householdId,
        kind: draft.kind,
        name: draft.name,
        amount: draft.amount,
        currency: draft.currency,
        envelope_id: draft.kind === 'expense' ? draft.envelopeId : null,
        account_id: draft.accountId,
        frequency: draft.frequency,
        starts_on: draft.startsOn,
      }),
    );
  }

  async deleteRecurring(id: string): Promise<void> {
    check(await this.supabase.from('recurring_payments').delete().eq('id', id));
  }

  /** Records the occurrence due on `due` as an entry with id `entryId`; fails if already settled. */
  async recordRecurring(
    id: string,
    due: string,
    entry: { id: string; amount: number; on: string; accountId: string | null },
  ): Promise<void> {
    check(
      await this.supabase.rpc('record_recurring', {
        p_id: id,
        p_due: due,
        p_entry_id: entry.id,
        p_amount: entry.amount,
        p_on: entry.on,
        p_account_id: entry.accountId,
      }),
    );
  }

  async skipRecurring(id: string, due: string): Promise<void> {
    check(await this.supabase.rpc('skip_recurring', { p_id: id, p_due: due }));
  }
}
