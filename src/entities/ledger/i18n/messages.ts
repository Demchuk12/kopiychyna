import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    goal: (target: string) => `Ціль ${target}`,
    goalProgress: (name: string) => `Прогрес цілі «${name}»`,
    spentProgress: (name: string) => `Витрачено з конверта «${name}» цього місяця`,
    spentOf: (spent: string, planned: string) => `витрачено ${spent} з ${planned}`,
    spent: (spent: string) => `витрачено ${spent}`,
    accountKinds: {
      cash: 'Готівка',
      debit: 'Дебетова карта',
      credit: 'Кредитна карта',
      deposit: 'Депозит',
    },
    shared: 'Спільний',
    available: (sum: string, limit: string) => `Доступно ${sum} з ${limit}`,
    debt: 'Борг',
  },
  en: {
    goal: (target: string) => `Goal ${target}`,
    goalProgress: (name: string) => `Progress toward "${name}"`,
    spentProgress: (name: string) => `Spent from "${name}" this month`,
    spentOf: (spent: string, planned: string) => `spent ${spent} of ${planned}`,
    spent: (spent: string) => `spent ${spent}`,
    accountKinds: {
      cash: 'Cash',
      debit: 'Debit card',
      credit: 'Credit card',
      deposit: 'Deposit',
    },
    shared: 'Shared',
    available: (sum: string, limit: string) => `${sum} of ${limit} available`,
    debt: 'Debt',
  },
});
