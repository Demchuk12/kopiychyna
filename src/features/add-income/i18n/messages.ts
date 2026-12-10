import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Новий дохід',
    amount: 'Сума',
    amountInvalid: 'Введіть суму більшу за нуль.',
    currency: 'Валюта',
    source: 'Джерело',
    sourcePlaceholder: 'Напр.: Зарплата, Фриланс',
    account: 'На рахунок',
    noAccount: 'Не вказувати',
    date: 'Дата',
    note: 'Нотатка',
    save: 'Зберегти',
    saved: (sum: string) => `Дохід ${sum} додано.`,
    failed: 'Дохід не збережено',
  },
  en: {
    title: 'New income',
    amount: 'Amount',
    amountInvalid: 'Enter an amount above zero.',
    currency: 'Currency',
    source: 'Source',
    sourcePlaceholder: 'E.g. Salary, Freelance',
    account: 'Into account',
    noAccount: 'Not specified',
    date: 'Date',
    note: 'Note',
    save: 'Save',
    saved: (sum: string) => `Income of ${sum} added.`,
    failed: 'The income was not saved',
  },
});
