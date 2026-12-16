import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, householdActivity } from '@entities/ledger';
import { Membership } from '@entities/session';
import { IncomeDialog } from '@features/add-income';
import { InstallCard } from '@features/install-app';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdIcon } from '@vadem/ui/icon';
import { AccountsOverview } from '@widgets/accounts-overview';
import { ActivityList } from '@widgets/activity-list';
import { DuePaymentsCard } from '@widgets/due-payments';
import { EnvelopeGrid } from '@widgets/envelope-grid';
import { OverviewSummary } from '@widgets/overview-summary';
import { TipsPanel } from '@widgets/tips-panel';
import { MESSAGES } from '../i18n/messages';

const RECENT = 8;

@Component({
  selector: 'kp-home-page',
  imports: [
    RouterLink,
    IncomeDialog,
    InstallCard,
    VdButton,
    VdIcon,
    AccountsOverview,
    ActivityList,
    DuePaymentsCard,
    EnvelopeGrid,
    OverviewSummary,
    TipsPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './home-page.scss',
  templateUrl: './home-page.html',
})
export class HomePage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  protected readonly membership = inject(Membership);
  protected readonly addingIncome = signal(false);

  protected readonly recent = computed(() =>
    householdActivity(
      this.ledger.incomes(),
      this.ledger.allocations(),
      this.ledger.expenses(),
    ).slice(0, RECENT),
  );
}
