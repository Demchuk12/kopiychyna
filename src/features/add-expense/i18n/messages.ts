import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Нова витрата',
    amount: (symbol: string) => `Сума, ${symbol}`,
    amountInvalid: 'Введіть суму більшу за нуль.',
    envelope: 'Конверт',
    choose: 'Оберіть конверт',
    date: 'Дата',
    note: 'Нотатка',
    notePlaceholder: 'Напр.: Сільпо, таксі',
    save: 'Записати',
    saved: (sum: string, envelope: string) => `Записано: ${sum} — ${envelope}`,
    failed: 'Витрату не збережено',
    noEnvelopes: 'Спершу створіть конверт для витрат.',
  },
  en: {
    title: 'New expense',
    amount: (symbol: string) => `Amount, ${symbol}`,
    amountInvalid: 'Enter an amount above zero.',
    envelope: 'Envelope',
    choose: 'Choose an envelope',
    date: 'Date',
    note: 'Note',
    notePlaceholder: 'E.g. groceries, taxi',
    save: 'Save',
    saved: (sum: string, envelope: string) => `Saved: ${sum} — ${envelope}`,
    failed: 'The expense was not saved',
    noEnvelopes: 'Create an envelope for spending first.',
  },
});
