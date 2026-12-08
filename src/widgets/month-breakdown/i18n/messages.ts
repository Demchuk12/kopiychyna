import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    label: 'Що показати',
    kinds: { spending: 'Витрати', income: 'Надходження' },
    titles: {
      spending: 'Витрати за конвертами',
      income: 'Надходження за джерелами',
    },
    totals: { spending: 'Витрачено', income: 'Отримано' },
    other: 'Інше',
    empty: {
      spending: 'За цей період витрат не було',
      income: 'За цей період надходжень не було',
    },
    reports: 'Усі звіти',
  },
  en: {
    label: 'Show',
    kinds: { spending: 'Spending', income: 'Income' },
    titles: {
      spending: 'Spending by envelope',
      income: 'Income by source',
    },
    totals: { spending: 'Spent', income: 'Received' },
    other: 'Other',
    empty: {
      spending: 'No spending in this period',
      income: 'No income in this period',
    },
    reports: 'All reports',
  },
});
