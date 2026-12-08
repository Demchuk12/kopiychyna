import { Injectable, computed, inject, signal } from '@angular/core';
import { Ledger } from '@entities/ledger';
import { ApiError, Rates } from '@shared/api';
import { I18n } from '@shared/i18n';
import { convert, localDate } from '@shared/lib';
import { AssistantApi } from '../api/assistant-api';
import type { AssistantContent, ChatEntry, Proposal, ProposalStatus } from './assistant.types';

const describe = (p: Proposal): string => {
  const sum = (minor: number, currency: string) => `${(minor / 100).toFixed(2)} ${currency}`;
  if (p.kind === 'expense')
    return `expense ${sum(p.amount, p.currency)} from envelope "${p.envelope}"`;
  if (p.kind === 'income') return `income ${sum(p.amount, p.currency)} from "${p.source}"`;
  return `distribution of "${p.income}": ${p.lines
    .map((l) => `${sum(l.amount, p.currency)} to "${l.envelope}"`)
    .join(', ')}`;
};

/**
 * The conversation with the assistant, kept for as long as the app is open. Proposals are saved
 * through the ledger like any form would save them; the assistant learns the outcome with the
 * person's next message.
 */
@Injectable({ providedIn: 'root' })
export class AssistantChat {
  private readonly api = inject(AssistantApi);
  private readonly ledger = inject(Ledger);
  private readonly rates = inject(Rates);
  private readonly i18n = inject(I18n);

  private history: AssistantContent[] = [];
  /** What happened to proposals since the last message, told to the assistant with the next one. */
  private notes: string[] = [];

  readonly entries = signal<readonly ChatEntry[]>([]);
  readonly statuses = signal<ReadonlyMap<string, ProposalStatus>>(new Map());
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly empty = computed(() => this.entries().length === 0);

  async send(text: string): Promise<boolean> {
    const message = text.trim();
    if (!message || this.busy()) return false;
    this.busy.set(true);
    this.error.set(null);
    this.entries.update((list) => [
      ...list,
      { id: crypto.randomUUID(), who: 'me', text: message, proposals: [] },
    ]);
    const notes = this.notes.length ? `[${this.notes.join(' ')}]\n\n` : '';
    try {
      const reply = await this.api.ask(
        notes + message,
        this.history,
        this.i18n.locale(),
        localDate(),
      );
      this.notes = [];
      this.history = [...this.history, ...reply.added];
      const text = reply.added
        .filter((c) => c.role === 'model')
        .flatMap((c) => c.parts)
        .filter((p) => typeof p.text === 'string' && !p.thought)
        .map((p) => p.text!.trim())
        .filter(Boolean)
        .join('\n\n');
      this.statuses.update((map) => {
        const next = new Map(map);
        for (const p of reply.proposals) next.set(p.id, 'pending');
        return next;
      });
      this.entries.update((list) => [
        ...list,
        { id: crypto.randomUUID(), who: 'assistant', text, proposals: reply.proposals },
      ]);
      return true;
    } catch (error) {
      // The message stays on screen; it was not answered, so it is not in the history either.
      this.entries.update((list) => list.slice(0, -1));
      this.error.set(error instanceof ApiError ? error.code : 'assistant_failed');
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  async confirm(proposal: Proposal): Promise<void> {
    if (
      this.statuses().get(proposal.id) !== 'pending' &&
      this.statuses().get(proposal.id) !== 'failed'
    ) {
      return;
    }
    this.setStatus(proposal.id, 'saving');
    try {
      await this.save(proposal);
      this.setStatus(proposal.id, 'saved');
      this.notes.push(`The person confirmed and saved: ${describe(proposal)}.`);
    } catch (error) {
      this.setStatus(proposal.id, 'failed');
      throw error;
    }
  }

  dismiss(proposal: Proposal): void {
    if (
      this.statuses().get(proposal.id) !== 'pending' &&
      this.statuses().get(proposal.id) !== 'failed'
    ) {
      return;
    }
    this.setStatus(proposal.id, 'dismissed');
    this.notes.push(`The person declined: ${describe(proposal)}.`);
  }

  clear(): void {
    this.history = [];
    this.notes = [];
    this.entries.set([]);
    this.statuses.set(new Map());
    this.error.set(null);
  }

  private setStatus(id: string, status: ProposalStatus): void {
    this.statuses.update((map) => new Map(map).set(id, status));
  }

  private save(p: Proposal): Promise<void> {
    if (p.kind === 'expense') {
      return this.ledger.addExpense({
        id: crypto.randomUUID(),
        envelopeId: p.envelopeId,
        amount: p.amount,
        spentOn: p.date,
        accountId: p.accountId,
        note: p.note,
      });
    }
    if (p.kind === 'income') {
      return this.ledger.addIncome({
        id: crypto.randomUUID(),
        amount: p.amount,
        currency: p.currency,
        receivedOn: p.date,
        source: p.source,
        accountId: p.accountId,
        note: p.note,
      });
    }
    const lines = p.lines.map((line) => {
      const amountTo =
        line.currency === p.currency
          ? line.amount
          : convert(line.amount, p.currency, line.currency, this.rates.table());
      if (!amountTo) throw new ApiError('no_rate');
      return { envelopeId: line.envelopeId, amountFrom: line.amount, amountTo };
    });
    return this.ledger.distribute({ id: p.incomeId, currency: p.currency }, lines);
  }
}
