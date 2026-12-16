import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { Ledger, householdActivity, searchActivity, type ActivityEntry } from '@entities/ledger';
import { I18n, LOCALE_TAGS, capitalize, injectMessages } from '@shared/i18n';
import { monthOf } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VD_SEARCH_INPUT } from '@vadem/ui/search-input';
import { VdSegment, VdSegmented } from '@vadem/ui/segmented';
import { ActivityList } from '@widgets/activity-list';
import { MESSAGES } from '../i18n/messages';

type Kind = 'all' | ActivityEntry['kind'];

/** Entries drawn at once; "more" adds as many again. */
const PAGE = 50;

/** Every entry the app keeps at hand, by month, with a search. */
@Component({
  selector: 'kp-entries-page',
  imports: [ActivityList, VdButton, VD_EMPTY_STATE, VD_SEARCH_INPUT, VdSegment, VdSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './entries-page.scss',
  templateUrl: './entries-page.html',
})
export class EntriesPage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly i18n = inject(I18n);

  protected readonly kinds: readonly Kind[] = ['all', 'expense', 'income', 'allocation'];
  protected readonly query = signal('');
  protected readonly kind = signal<Kind>('all');

  private readonly all = computed(() =>
    householdActivity(this.ledger.incomes(), this.ledger.allocations(), this.ledger.expenses()),
  );
  protected readonly empty = computed(() => this.all().length === 0);
  private readonly found = computed(() =>
    searchActivity(this.all(), this.query(), this.ledger.envelopes()).filter(
      (entry) => this.kind() === 'all' || entry.kind === this.kind(),
    ),
  );

  /** A new query or kind starts from the first page again. */
  private readonly limit = linkedSignal({
    source: () => [this.query(), this.kind()],
    computation: () => PAGE,
  });
  protected readonly hasMore = computed(() => this.found().length > this.limit());

  protected readonly months = computed(() => {
    const format = new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], {
      month: 'long',
      year: 'numeric',
    });
    const groups = new Map<string, ActivityEntry[]>();
    for (const entry of this.found().slice(0, this.limit())) {
      const month = monthOf(entry.date);
      groups.set(month, [...(groups.get(month) ?? []), entry]);
    }
    return [...groups].map(([month, entries]) => ({
      month,
      label: capitalize(format.format(new Date(`${month}-15T12:00:00`))),
      entries,
    }));
  });

  protected setKind(value: string | null): void {
    this.kind.set(this.kinds.find((kind) => kind === value) ?? 'all');
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGE);
  }
}
