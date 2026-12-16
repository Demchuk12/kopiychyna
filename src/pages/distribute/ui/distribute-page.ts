import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Ledger, type ActivityEntry } from '@entities/ledger';
import { Membership } from '@entities/session';
import { DistributeForm } from '@features/distribute-income';
import { I18n, LOCALE_TAGS, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { ActivityList, EntryMenu } from '@widgets/activity-list';
import { MESSAGES } from '../i18n/messages';

@Component({
  selector: 'kp-distribute-page',
  imports: [
    RouterLink,
    DistributeForm,
    VdAlertDialog,
    VdButton,
    VD_CARD,
    VD_EMPTY_STATE,
    VdIcon,
    ActivityList,
    EntryMenu,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './distribute-page.scss',
  templateUrl: './distribute-page.html',
  host: { '(window:beforeunload)': 'warnOnClose($event)' },
})
export class DistributePage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  protected readonly money = injectMoneyFormat();

  /** Route parameter. */
  readonly incomeId = input('');
  readonly poolCurrency = input('');

  protected readonly income = computed(() => this.ledger.income(this.incomeId()));
  protected readonly remaining = computed(() => this.ledger.remaining().get(this.incomeId()) ?? 0);
  protected readonly poolRemaining = computed(
    () =>
      this.ledger.unallocated().find(({ currency }) => currency === this.poolCurrency())?.amount ??
      0,
  );
  protected readonly entry = computed<ActivityEntry | null>(() => {
    const income = this.income();
    return income
      ? {
          kind: 'income',
          id: income.id,
          date: income.receivedOn,
          createdAt: income.createdAt,
          income,
        }
      : null;
  });
  protected readonly distributed = computed<ActivityEntry[]>(() =>
    this.ledger
      .allocations()
      .filter((a) => a.incomeId === this.incomeId())
      .map((allocation) => ({
        kind: 'allocation',
        id: allocation.id,
        date: allocation.createdAt.slice(0, 10),
        createdAt: allocation.createdAt,
        allocation,
      })),
  );
  protected readonly meta = computed(() => {
    const income = this.income();
    if (!income) return '';
    const date = new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], {
      dateStyle: 'long',
    }).format(new Date(`${income.receivedOn}T12:00:00`));
    return this.t().received(date, this.membership.nameOf(income.createdBy));
  });

  private readonly form = viewChild(DistributeForm);
  protected readonly leaving = signal(false);
  private answer: ((leave: boolean) => void) | null = null;

  private unsaved(): boolean {
    return (!!this.poolCurrency() || !!this.income()) && !!this.form()?.dirty();
  }

  /** Asked by the router: typed sums are not dropped without a word; those being saved are safe. */
  canLeave(): boolean | Promise<boolean> {
    if (!this.unsaved() || this.form()?.busy()) return true;
    this.leaving.set(true);
    return new Promise((resolve) => (this.answer = resolve));
  }

  protected readonly leave = (): void => this.answer?.(true);

  protected stay(): void {
    this.answer?.(false);
  }

  protected warnOnClose(event: BeforeUnloadEvent): void {
    if (this.unsaved()) event.preventDefault();
  }

  protected async afterDelete(): Promise<void> {
    await this.router.navigateByUrl('/incomes');
  }
}
