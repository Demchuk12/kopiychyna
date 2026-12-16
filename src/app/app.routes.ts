import type { Routes } from '@angular/router';
import { leaveConfirmed, signedIn, signedOut, withHousehold, withoutHousehold } from './guards';

/** A title is a key of the app's texts: see AppTitle. */
export const routes: Routes = [
  {
    path: 'login',
    title: 'login',
    canActivate: [signedOut],
    loadComponent: () => import('@pages/login').then((m) => m.LoginPage),
  },
  {
    path: 'join/:code',
    title: 'join',
    canActivate: [signedIn],
    loadComponent: () => import('@pages/welcome').then((m) => m.WelcomePage),
  },
  {
    path: 'welcome',
    title: 'welcome',
    canActivate: [signedIn, withoutHousehold],
    loadComponent: () => import('@pages/welcome').then((m) => m.WelcomePage),
  },
  {
    path: '',
    canActivate: [signedIn, withHousehold],
    loadComponent: () => import('./layouts/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'home',
        loadComponent: () => import('@pages/home').then((m) => m.HomePage),
      },
      {
        path: 'envelopes/:envelopeId',
        title: 'envelope',
        loadComponent: () => import('@pages/envelope').then((m) => m.EnvelopePage),
      },
      {
        path: 'entries',
        title: 'entries',
        loadComponent: () => import('@pages/entries').then((m) => m.EntriesPage),
      },
      {
        path: 'incomes',
        title: 'incomes',
        loadComponent: () => import('@pages/incomes').then((m) => m.IncomesPage),
      },
      {
        path: 'incomes/distribute/:poolCurrency',
        title: 'distribute',
        canDeactivate: [leaveConfirmed],
        loadComponent: () => import('@pages/distribute').then((m) => m.DistributePage),
      },
      {
        path: 'incomes/:incomeId',
        title: 'distribute',
        canDeactivate: [leaveConfirmed],
        loadComponent: () => import('@pages/distribute').then((m) => m.DistributePage),
      },
      {
        path: 'assistant',
        title: 'assistant',
        loadComponent: () => import('@pages/assistant').then((m) => m.AssistantPage),
      },
      {
        path: 'accounts',
        title: 'accounts',
        loadComponent: () => import('@pages/accounts').then((m) => m.AccountsPage),
      },
      {
        path: 'recurring',
        title: 'recurring',
        loadComponent: () => import('@pages/recurring').then((m) => m.RecurringPage),
      },
      {
        path: 'reports',
        title: 'reports',
        loadComponent: () => import('@pages/reports').then((m) => m.ReportsPage),
      },
      {
        path: 'settings',
        title: 'settings',
        loadComponent: () => import('@pages/settings').then((m) => m.SettingsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
