import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Регулярні платежі',
    all: 'Усі',
    overdue: (days: number) => `прострочено на ${days} дн.`,
    today: 'сьогодні',
    tomorrow: 'завтра',
    soon: (days: number) => `через ${days} дн.`,
    income: 'дохід',
    record: 'Записати',
    recordLabel: (name: string) => `Записати «${name}»`,
  },
  en: {
    title: 'Recurring payments',
    all: 'All',
    overdue: (days: number) => `${days} ${days === 1 ? 'day' : 'days'} overdue`,
    today: 'today',
    tomorrow: 'tomorrow',
    soon: (days: number) => `in ${days} days`,
    income: 'income',
    record: 'Record',
    recordLabel: (name: string) => `Record "${name}"`,
  },
});
