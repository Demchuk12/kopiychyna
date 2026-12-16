import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { ApiError, SUPABASE } from '@shared/api';
import { localDate, shiftMonth } from '@shared/lib';
import { LedgerApi, type LedgerSnapshot } from '../api/ledger-api';
import { HISTORY_MONTHS, RELOAD_DELAY_MS } from '../config/ledger.config';
import { splitAcrossIncomes } from '../lib/split-across-incomes';
import type {
  AccountDraft,
  AccountTransfer,
  AccountWithBalance,
  Allocation,
  DistributionLine,
  EnvelopeDraft,
  EnvelopeWithBalance,
  Expense,
  Income,
  LedgerStatus,
  RecurringDraft,
  Template,
} from './ledger.types';

/** Tables whose changes by the other person the app follows. */
const FOLLOWED = [
  'envelopes',
  'incomes',
  'allocations',
  'expenses',
  'distribution_templates',
  'template_items',
  'accounts',
  'account_transfers',
  'recurring_payments',
] as const;

const EMPTY: LedgerSnapshot = {
  envelopes: [],
  balances: new Map(),
  incomes: [],
  remaining: new Map(),
  allocations: [],
  expenses: [],
  templates: [],
  accounts: [],
  accountBalances: new Map(),
  accountTransfers: [],
  recurring: [],
};

/**
 * The household's books, live. Every write and every change made by the other person reloads the
 * whole recent picture: a family's year is small, and one consistent snapshot is simpler than
 * patching derived balances row by row.
 */
@Injectable({ providedIn: 'root' })
export class Ledger {
  private readonly api = inject(LedgerApi);
  private readonly supabase = inject(SUPABASE);

  private readonly snapshot = signal<LedgerSnapshot>(EMPTY);
  readonly status = signal<LedgerStatus>('idle');

  private householdId: string | null = null;
  private userId: string | null = null;
  private channel: RealtimeChannel | null = null;
  private reloadTimer: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;

  readonly envelopes = computed<EnvelopeWithBalance[]>(() => {
    const { envelopes, balances } = this.snapshot();
    return envelopes.map((envelope) => ({ ...envelope, balance: balances.get(envelope.id) ?? 0 }));
  });
  readonly activeEnvelopes = computed(() => this.envelopes().filter((e) => !e.archived));
  readonly incomes = computed(() => this.snapshot().incomes);
  readonly allocations = computed(() => this.snapshot().allocations);
  readonly expenses = computed(() => this.snapshot().expenses);
  readonly templates = computed(() => this.snapshot().templates);

  readonly accounts = computed<AccountWithBalance[]>(() => {
    const { accounts, accountBalances } = this.snapshot();
    return accounts.map((account) => ({
      ...account,
      balance: accountBalances.get(account.id) ?? account.openingBalance,
    }));
  });
  readonly activeAccounts = computed(() => this.accounts().filter((a) => !a.archived));
  readonly accountTransfers = computed(() => this.snapshot().accountTransfers);
  readonly recurring = computed(() => this.snapshot().recurring);

  /** What is left of each income still being distributed. */
  readonly remaining = computed(() => this.snapshot().remaining);
  readonly openIncomes = computed(() =>
    this.incomes().filter((income) => (this.remaining().get(income.id) ?? 0) > 0),
  );
  /** Undistributed money, one sum per currency. */
  readonly unallocated = computed(() => {
    const sums = new Map<string, number>();
    for (const income of this.openIncomes()) {
      const left = this.remaining().get(income.id) ?? 0;
      sums.set(income.currency, (sums.get(income.currency) ?? 0) + left);
    }
    return [...sums].map(([currency, amount]) => ({ currency, amount }));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.disconnect());
  }

  envelope(id: string): EnvelopeWithBalance | undefined {
    return this.envelopes().find((envelope) => envelope.id === id);
  }

  account(id: string): AccountWithBalance | undefined {
    return this.accounts().find((account) => account.id === id);
  }

  income(id: string): Income | undefined {
    return this.incomes().find((income) => income.id === id);
  }

  /** Opens the household's books and follows them. Calling it again for the same pair is a no-op. */
  connect(householdId: string, userId: string): void {
    if (this.householdId === householdId && this.userId === userId) return;
    this.disconnect();
    this.householdId = householdId;
    this.userId = userId;
    this.status.set('loading');
    void this.reload();

    let channel = this.supabase.channel(`ledger:${householdId}`);
    for (const table of FOLLOWED) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` },
        () => this.scheduleReload(),
      );
    }
    // Back from the background or offline: catch up on whatever was missed.
    this.channel = channel.subscribe((state) => {
      if (state === 'SUBSCRIBED' && this.status() === 'ready') this.scheduleReload();
    });
  }

  disconnect(): void {
    if (this.channel) void this.supabase.removeChannel(this.channel);
    if (this.reloadTimer) clearTimeout(this.reloadTimer);
    this.channel = null;
    this.reloadTimer = null;
    this.householdId = null;
    this.userId = null;
    this.generation++;
    this.snapshot.set(EMPTY);
    this.status.set('idle');
  }

  async reload(): Promise<void> {
    if (!this.householdId) return;
    const generation = ++this.generation;
    const since = `${shiftMonth(localDate().slice(0, 7), -(HISTORY_MONTHS - 1))}-01`;
    try {
      const snapshot = await this.api.load(since);
      // A later reload (or a sign-out) has superseded this one.
      if (generation !== this.generation) return;
      this.snapshot.set(snapshot);
      this.status.set('ready');
    } catch {
      if (generation === this.generation && this.status() !== 'ready') this.status.set('error');
    }
  }

  private scheduleReload(): void {
    if (this.reloadTimer) clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => {
      this.reloadTimer = null;
      void this.reload();
    }, RELOAD_DELAY_MS);
  }

  private ids(): { householdId: string; userId: string } {
    if (!this.householdId || !this.userId) throw new Error('Ledger is not connected');
    return { householdId: this.householdId, userId: this.userId };
  }

  private async write(work: (ids: { householdId: string; userId: string }) => Promise<void>) {
    await work(this.ids());
    await this.reload();
  }

  // Writes ---------------------------------------------------------------------------------------

  saveEnvelope(draft: EnvelopeDraft): Promise<void> {
    return this.write(({ householdId }) => this.api.saveEnvelope(householdId, draft));
  }

  addEnvelopes(drafts: readonly EnvelopeDraft[]): Promise<void> {
    return this.write(({ householdId }) => this.api.addEnvelopes(householdId, drafts));
  }

  setArchived(id: string, archived: boolean): Promise<void> {
    return this.write(() => this.api.setArchived(id, archived));
  }

  reorder(ids: readonly string[]): Promise<void> {
    return this.write(() => this.api.reorder(ids));
  }

  addIncome(income: Omit<Income, 'createdBy' | 'createdAt'>): Promise<void> {
    return this.write(({ householdId, userId }) => this.api.addIncome(householdId, income, userId));
  }

  updateIncome(income: Omit<Income, 'createdBy' | 'createdAt'>): Promise<void> {
    return this.write(() => this.api.updateIncome(income));
  }

  deleteIncome(id: string): Promise<void> {
    return this.write(() => this.api.deleteIncome(id));
  }

  distribute(income: Pick<Income, 'id' | 'currency'>, lines: readonly DistributionLine[]) {
    const nonEmpty = lines.filter((line) => line.amountFrom > 0 && line.amountTo > 0);
    const allocations = nonEmpty.map((line) => ({ ...line, incomeId: income.id }));
    return this.write(({ householdId, userId }) =>
      this.api.distribute(householdId, income.currency, allocations, userId),
    );
  }

  /** Uses undistributed income in receipt order and saves every allocation in one write. */
  distributeAvailable(currency: string, lines: readonly DistributionLine[]) {
    return this.write(({ householdId, userId }) => {
      const sources = this.openIncomes()
        .filter((income) => income.currency === currency)
        .sort(
          (a, b) =>
            a.receivedOn.localeCompare(b.receivedOn) ||
            a.createdAt.localeCompare(b.createdAt) ||
            a.id.localeCompare(b.id),
        )
        .map((income) => ({ incomeId: income.id, amount: this.remaining().get(income.id) ?? 0 }));
      const requested = lines.reduce((sum, line) => sum + line.amountFrom, 0);
      if (requested > sources.reduce((sum, source) => sum + source.amount, 0)) {
        throw new ApiError('over_allocated');
      }
      const allocations = splitAcrossIncomes(sources, lines);
      if (!allocations) throw new ApiError('distribution_conversion_too_small');
      return this.api.distribute(householdId, currency, allocations, userId);
    });
  }

  transfer(
    transfer: Pick<
      Allocation,
      'id' | 'fromEnvelopeId' | 'toEnvelopeId' | 'amountFrom' | 'currencyFrom' | 'amountTo' | 'note'
    >,
  ): Promise<void> {
    return this.write(({ householdId, userId }) =>
      this.api.transfer(householdId, transfer, userId),
    );
  }

  deleteAllocation(id: string): Promise<void> {
    return this.write(() => this.api.deleteAllocation(id));
  }

  addExpense(expense: Omit<Expense, 'createdBy' | 'createdAt'>): Promise<void> {
    return this.write(({ householdId, userId }) =>
      this.api.addExpense(householdId, expense, userId),
    );
  }

  updateExpense(expense: Omit<Expense, 'createdBy' | 'createdAt'>): Promise<void> {
    return this.write(() => this.api.updateExpense(expense));
  }

  deleteExpense(id: string): Promise<void> {
    return this.write(() => this.api.deleteExpense(id));
  }

  saveTemplate(template: Template): Promise<void> {
    return this.write(({ householdId }) => this.api.saveTemplate(householdId, template));
  }

  deleteTemplate(id: string): Promise<void> {
    return this.write(() => this.api.deleteTemplate(id));
  }

  saveAccount(draft: AccountDraft): Promise<void> {
    return this.write(({ householdId }) => this.api.saveAccount(householdId, draft));
  }

  setAccountArchived(id: string, archived: boolean): Promise<void> {
    return this.write(() => this.api.setAccountArchived(id, archived));
  }

  moveBetweenAccounts(transfer: Omit<AccountTransfer, 'createdBy' | 'createdAt'>): Promise<void> {
    return this.write(({ householdId, userId }) =>
      this.api.moveBetweenAccounts(householdId, transfer, userId),
    );
  }

  deleteAccountTransfer(id: string): Promise<void> {
    return this.write(() => this.api.deleteAccountTransfer(id));
  }

  saveRecurring(draft: RecurringDraft): Promise<void> {
    return this.write(({ householdId }) => this.api.saveRecurring(householdId, draft));
  }

  deleteRecurring(id: string): Promise<void> {
    return this.write(() => this.api.deleteRecurring(id));
  }

  recordRecurring(
    id: string,
    due: string,
    entry: { id: string; amount: number; on: string; accountId: string | null },
  ): Promise<void> {
    return this.write(() => this.api.recordRecurring(id, due, entry));
  }

  skipRecurring(id: string, due: string): Promise<void> {
    return this.write(() => this.api.skipRecurring(id, due));
  }
}
