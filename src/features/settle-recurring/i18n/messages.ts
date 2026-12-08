import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: (name: string) => `Записати «${name}»`,
    amount: 'Сума цього разу',
    amountInvalid: 'Введіть суму більшу за нуль.',
    date: 'Дата',
    account: 'Рахунок',
    noAccount: 'Не вказувати',
    record: 'Записати',
    distribute: 'Записати й розподілити',
    recorded: (sum: string) => `Записано: ${sum}.`,
    failed: 'Платіж не записано',
    skip: 'Пропустити',
    skipped: (name: string) => `«${name}» цього разу пропущено.`,
    skipFailed: 'Не вдалося пропустити',
  },
  en: {
    title: (name: string) => `Record "${name}"`,
    amount: 'Amount this time',
    amountInvalid: 'Enter an amount above zero.',
    date: 'Date',
    account: 'Account',
    noAccount: 'Not specified',
    record: 'Record',
    distribute: 'Record and distribute',
    recorded: (sum: string) => `Recorded: ${sum}.`,
    failed: 'The payment was not recorded',
    skip: 'Skip',
    skipped: (name: string) => `"${name}" skipped this time.`,
    skipFailed: 'Could not skip it',
  },
});
