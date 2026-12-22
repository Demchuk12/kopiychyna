import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Ledger } from '@entities/ledger';
import { Membership, Session } from '@entities/session';
import { ExpenseDialog } from '@features/add-expense';
import { injectMessages } from '@shared/i18n';
import { inDemo, leaveDemo } from '@shared/lib';
import { VD_ALERT } from '@vadem/ui/alert';
import { VdButton } from '@vadem/ui/button';
import { VdIcon, type VdIconName } from '@vadem/ui/icon';
import { VD_MENU } from '@vadem/ui/menu';
import { VD_NAVIGATION_LIST } from '@vadem/ui/navigation-list';
import { VdSkeleton } from '@vadem/ui/skeleton';
import { MESSAGES } from '../../i18n/messages';

interface NavItem {
  path: string;
  icon: VdIconName;
  key:
    | 'home'
    | 'entries'
    | 'incomes'
    | 'accounts'
    | 'recurring'
    | 'assistant'
    | 'reports'
    | 'settings';
  /** Whether the phone's tab bar shows it itself; the rest open from its "More". */
  tab: boolean;
}

const NAV: readonly NavItem[] = [
  { path: '/', icon: 'layout-dashboard', key: 'home', tab: true },
  { path: '/entries', icon: 'activity', key: 'entries', tab: false },
  { path: '/incomes', icon: 'trending-up', key: 'incomes', tab: true },
  { path: '/accounts', icon: 'credit-card', key: 'accounts', tab: false },
  { path: '/recurring', icon: 'refresh-cw', key: 'recurring', tab: false },
  { path: '/assistant', icon: 'message-circle', key: 'assistant', tab: false },
  { path: '/reports', icon: 'bar-chart', key: 'reports', tab: true },
  { path: '/settings', icon: 'settings', key: 'settings', tab: false },
];

/**
 * The signed-in app: a sidebar on wide screens, a tab bar with a central "+" on phones. It opens
 * the household's books for every page inside it.
 */
@Component({
  selector: 'kp-main-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    VD_ALERT,
    VdButton,
    VdIcon,
    VD_MENU,
    VD_NAVIGATION_LIST,
    VdSkeleton,
    ExpenseDialog,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './main-layout.scss',
  templateUrl: './main-layout.html',
})
export class MainLayout {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly ledger = inject(Ledger);
  protected readonly membership = inject(Membership);
  protected readonly demo = inDemo();
  protected readonly leaveDemo = leaveDemo;
  protected readonly nav = NAV;
  protected readonly tabs = NAV.filter((item) => item.tab);
  protected readonly more = NAV.filter((item) => !item.tab);
  protected readonly adding = signal(false);

  constructor() {
    const session = inject(Session);
    effect(() => {
      const household = this.membership.household();
      const user = session.user();
      if (household && user) this.ledger.connect(household.id, user.id);
      else this.ledger.disconnect();
    });
  }
}
