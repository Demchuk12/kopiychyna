import { Injectable, inject } from '@angular/core';
import { SUPABASE, check, unwrap } from '@shared/api';
import type {
  Allocation,
  DistributionLine,
  Envelope,
  EnvelopeDraft,
  Expense,
  Income,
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
  note: string | null;
  created_by: string | null;
  created_at: string;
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
  note: row.note,
  createdBy: row.created_by,
  createdAt: row.created_at,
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
}

/** Reads and writes the household's books. RLS scopes every query to the caller's household. */
@Injectable({ providedIn: 'root' })
export class LedgerApi {
  private readonly supabase = inject(SUPABASE);

  async load(since: string): Promise<LedgerSnapshot> {
    const db = this.supabase;
    const [envelopes, balances, incomes, open, allocations, expenses, templates] =
      await Promise.all([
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
        note: income.note,
        created_by: userId,
      }),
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
        note: expense.note,
        created_by: userId,
      }),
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
}
