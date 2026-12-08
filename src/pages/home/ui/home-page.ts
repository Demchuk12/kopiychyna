import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, recentActivity } from '@entities/ledger';
import { Membership } from '@entities/session';
import { IncomeDialog } from '@features/add-income';
import { InstallCard } from '@features/install-app';
import { injectMessages } from '@shared/i18n';
import { localDate, monthOf, monthPeriod } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdIcon } from '@vadem/ui/icon';
import { AccountsOverview } from '@widgets/accounts-overview';
import { ActivityList } from '@widgets/activity-list';
import { DuePaymentsCard } from '@widgets/due-payments';
import { EnvelopeGrid } from '@widgets/envelope-grid';
import { MonthBreakdown } from '@widgets/month-breakdown';
import { MonthPlanCard } from '@widgets/month-plan';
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
    VD_CARD,
    VdIcon,
    AccountsOverview,
    ActivityList,
    DuePaymentsCard,
    EnvelopeGrid,
    MonthBreakdown,
    MonthPlanCard,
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
  protected readonly month = monthPeriod(monthOf(localDate()));

  protected readonly recent = computed(() =>
    recentActivity(
      this.ledger.incomes(),
      this.ledger.allocations(),
      this.ledger.expenses(),
      RECENT,
    ),
  );
}
