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
      spending: 'Цього місяця витрат не було',
      income: 'Цього місяця надходжень не було',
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
      spending: 'No spending this month',
      income: 'No income this month',
    },
    reports: 'All reports',
  },
});
