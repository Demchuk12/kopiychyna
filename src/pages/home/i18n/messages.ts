import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    hello: (name: string) => (name ? `Привіт, ${name}!` : 'Привіт!'),
    addIncome: 'Додати дохід',
    recent: 'Останні записи',
    all: 'Усі доходи',
  },
  en: {
    hello: (name: string) => (name ? `Hi, ${name}!` : 'Hi!'),
    addIncome: 'Add income',
    recent: 'Recent entries',
    all: 'All income',
  },
});
