import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { EnvelopeIcon, Ledger, type ActivityEntry } from '@entities/ledger';
import { Membership } from '@entities/session';
import { I18n, LOCALE_TAGS, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { MESSAGES } from '../../i18n/messages';
import { EntryMenu } from '../entry-menu/entry-menu';

interface Row {
  entry: ActivityEntry;
  icon: string;
  hue: number | null;
  title: string;
  note: string | null;
  link: string[] | null;
  amount: string;
  /** In, out or neither, from the point of view of the list. */
  sign: 'in' | 'out' | 'move';
  author: string;
}

/** Incomes, expenses and transfers as one list, each with its menu. */
@Component({
  selector: 'kp-activity-list',
  imports: [RouterLink, EnvelopeIcon, EntryMenu, VD_EMPTY_STATE],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './activity-list.scss',
  templateUrl: './activity-list.html',
})
export class ActivityList {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly i18n = inject(I18n);
  private readonly money = injectMoneyFormat();

  readonly entries = input.required<readonly ActivityEntry[]>();
  /** The envelope the list belongs to: its transfers read as in or out. */
  readonly envelopeId = input<string | null>(null);

  /** Fades in a row that arrives while the list is on screen; for a list nothing filters. */
  readonly revealNew = input(false, { transform: booleanAttribute });

  private readonly shown = signal(false);
  protected readonly entering = computed(() =>
    this.revealNew() && this.shown() ? 'entering' : '',
  );

  constructor() {
    afterNextRender(() => this.shown.set(true));
  }

  private readonly dates = computed(
    () =>
      new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], { day: 'numeric', month: 'short' }),
  );

  protected readonly rows = computed<Row[]>(() => {
    const t = this.t();
    const envelopes = new Map(this.ledger.envelopes().map((e) => [e.id, e]));
    const nameOf = (id: string | null) => (id && envelopes.get(id)?.name) || t.removed;
    const here = this.envelopeId();

    return this.entries().map((entry): Row => {
      const author = this.membership.nameOf(
        entry.kind === 'income'
          ? entry.income.createdBy
          : entry.kind === 'expense'
            ? entry.expense.createdBy
            : entry.allocation.createdBy,
      );
      if (entry.kind === 'income') {
        const { income } = entry;
        return {
          entry,
          icon: 'trending-up',
          hue: 140,
          title: income.source,
          note: income.note,
          link: ['/incomes', income.id],
          amount: this.money(income.amount, income.currency),
          sign: 'in',
          author,
        };
      }
      if (entry.kind === 'expense') {
        const { expense } = entry;
        const envelope = envelopes.get(expense.envelopeId);
        return {
          entry,
          icon: envelope?.icon ?? 'tag',
          hue: envelope?.color ?? null,
          title: here ? (expense.note ?? nameOf(expense.envelopeId)) : nameOf(expense.envelopeId),
          note: here ? null : expense.note,
          link: here ? null : ['/envelopes', expense.envelopeId],
          amount: this.money(expense.amount, envelope?.currency ?? 'UAH'),
          sign: 'out',
          author,
        };
      }
      const { allocation } = entry;
      const target = envelopes.get(allocation.toEnvelopeId);
      const incoming = here === null || allocation.toEnvelopeId === here;
      return {
        entry,
        icon: allocation.incomeId ? (target?.icon ?? 'trending-up') : 'arrow-up-down',
        hue: allocation.incomeId ? (target?.color ?? null) : null,
        title: allocation.incomeId
          ? here
            ? t.fromIncome(this.ledger.income(allocation.incomeId)?.source ?? t.income)
            : t.distributed(nameOf(allocation.toEnvelopeId))
          : t.transfer(nameOf(allocation.fromEnvelopeId), nameOf(allocation.toEnvelopeId)),
        note: allocation.note,
        link: null,
        amount: incoming
          ? this.money(allocation.amountTo, target?.currency ?? allocation.currencyFrom)
          : this.money(allocation.amountFrom, allocation.currencyFrom),
        sign: here === null ? 'move' : incoming ? 'in' : 'out',
        author,
      };
    });
  });

  protected date(text: string): string {
    const [y, m, d] = text.split('-').map(Number);
    return this.dates().format(new Date(y, m - 1, d));
  }
}
