import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Регулярні платежі',
    add: 'Додати платіж',
    empty: 'Регулярних платежів ще немає',
    emptyText:
      'Додайте оренду, комуналку, підписки чи зарплату: у день платежу застосунок нагадає й запише його, коли ви підтвердите.',
    income: 'Дохід',
    frequencies: { weekly: 'щотижня', monthly: 'щомісяця', yearly: 'щороку' },
    next: (date: string) => `наступний ${date}`,
    overdue: (date: string) => `прострочено з ${date}`,
    edit: (name: string) => `Змінити «${name}»`,
  },
  en: {
    title: 'Recurring payments',
    add: 'Add payment',
    empty: 'No recurring payments yet',
    emptyText:
      'Add rent, utilities, subscriptions or a salary: on the day the app reminds you and records it once you confirm.',
    income: 'Income',
    frequencies: { weekly: 'every week', monthly: 'every month', yearly: 'every year' },
    next: (date: string) => `next on ${date}`,
    overdue: (date: string) => `overdue since ${date}`,
    edit: (name: string) => `Edit "${name}"`,
  },
});
