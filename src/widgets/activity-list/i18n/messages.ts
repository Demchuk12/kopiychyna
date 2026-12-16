import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    empty: 'Ще немає записів',
    emptyText: 'Додайте дохід або першу витрату.',
    income: 'Дохід',
    distributed: (to: string) => `Розподіл → ${to}`,
    fromIncome: (source: string) => `З доходу «${source}»`,
    transfer: (from: string, to: string) => `${from} → ${to}`,
    removed: 'видалений конверт',
    actions: (name: string) => `Дії із записом: ${name}`,
    edit: 'Змінити',
    remove: 'Видалити',
  },
  en: {
    empty: 'No entries yet',
    emptyText: 'Add an income or your first expense.',
    income: 'Income',
    distributed: (to: string) => `Distributed → ${to}`,
    fromIncome: (source: string) => `From income "${source}"`,
    transfer: (from: string, to: string) => `${from} → ${to}`,
    removed: 'deleted envelope',
    actions: (name: string) => `Entry actions: ${name}`,
    edit: 'Edit',
    remove: 'Delete',
  },
});
