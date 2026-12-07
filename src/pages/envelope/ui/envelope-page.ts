import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { EnvelopeIcon, Ledger, envelopeHistory } from '@entities/ledger';
import { ExpenseDialog } from '@features/add-expense';
import { EnvelopeDialog } from '@features/edit-envelope';
import { TransferDialog } from '@features/transfer-money';
import { I18n, LOCALE_TAGS, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { localDate, monthOf } from '@shared/lib';
import { VdBadge } from '@vadem/ui/badge';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { VdProgress } from '@vadem/ui/progress';
import { ActivityList } from '@widgets/activity-list';
import { MESSAGES } from '../i18n/messages';

@Component({
  selector: 'kp-envelope-page',
  imports: [
    RouterLink,
    EnvelopeIcon,
    ExpenseDialog,
    EnvelopeDialog,
    TransferDialog,
    VdBadge,
    VdButton,
    VD_CARD,
    VD_EMPTY_STATE,
    VdIcon,
    VdProgress,
    ActivityList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './envelope-page.scss',
  templateUrl: './envelope-page.html',
})
export class EnvelopePage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly i18n = inject(I18n);
  protected readonly money = injectMoneyFormat();

  /** Route parameter. */
  readonly envelopeId = input.required<string>();
  /** Query parameter: a tip's "move money" opens the transfer toward this envelope. */
  readonly transferTo = input<string | undefined>(undefined);

  protected readonly envelope = computed(() => this.ledger.envelope(this.envelopeId()));
  protected readonly history = computed(() =>
    envelopeHistory(this.envelopeId(), this.ledger.allocations(), this.ledger.expenses()),
  );
  protected readonly spentThisMonth = computed(() => {
    const month = monthOf(localDate());
    return this.ledger
      .expenses()
      .filter((e) => e.envelopeId === this.envelopeId() && monthOf(e.spentOn) === month)
      .reduce((sum, e) => sum + e.amount, 0);
  });
  protected readonly goal = computed(() => {
    const e = this.envelope();
    if (!e?.targetAmount) return null;
    const date = e.targetDate
      ? new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], { dateStyle: 'medium' }).format(
          new Date(`${e.targetDate}T12:00:00`),
        )
      : '';
    return {
      text: this.t().goal(this.money(e.targetAmount, e.currency), date),
      left: Math.max(0, e.targetAmount - e.balance),
      share: Math.max(0, Math.min(1, e.balance / e.targetAmount)),
    };
  });

  protected readonly addingExpense = signal(false);
  protected readonly transferring = signal(false);
  protected readonly editing = signal(false);

  constructor() {
    effect(() => {
      if (this.transferTo() && this.envelope()) untracked(() => this.transferring.set(true));
    });
  }
}
