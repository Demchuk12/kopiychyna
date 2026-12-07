import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Доходи',
    add: 'Додати дохід',
    empty: 'Доходів ще немає',
    emptyText: 'Додайте зарплату чи інше надходження й розкладіть його по конвертах.',
    left: (sum: string) => `не розподілено ${sum}`,
    done: 'розподілено',
    month: 'Разом за місяць',
  },
  en: {
    title: 'Income',
    add: 'Add income',
    empty: 'No income yet',
    emptyText: 'Add a salary or other income and put it into envelopes.',
    left: (sum: string) => `${sum} not distributed`,
    done: 'distributed',
    month: 'Month total',
  },
});
