import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    goal: (target: string) => `Ціль ${target}`,
    goalProgress: (name: string) => `Прогрес цілі «${name}»`,
    overspent: 'Перевитрата',
    saving: 'Відкладення',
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
    overspent: 'Overspent',
    saving: 'Savings',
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
