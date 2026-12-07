import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: (from: string) => `Перекласти з «${from}»`,
    available: (sum: string) => `Зараз у конверті: ${sum}`,
    to: 'Куди',
    choose: 'Оберіть конверт',
    amount: (symbol: string) => `Сума, ${symbol}`,
    received: (symbol: string) => `Надійде, ${symbol}`,
    receivedHint: 'За курсом НБУ; змініть, якщо обмін був за іншим курсом.',
    invalid: 'Введіть суму більшу за нуль.',
    note: 'Нотатка',
    save: 'Перекласти',
    saved: 'Гроші перекладено',
    failed: 'Переказ не збережено',
    noTargets: 'Немає іншого конверта, куди можна перекласти.',
  },
  en: {
    title: (from: string) => `Move money from "${from}"`,
    available: (sum: string) => `Now in the envelope: ${sum}`,
    to: 'To',
    choose: 'Choose an envelope',
    amount: (symbol: string) => `Amount, ${symbol}`,
    received: (symbol: string) => `Arrives as, ${symbol}`,
    receivedHint: 'At the NBU rate; change it if the exchange used another rate.',
    invalid: 'Enter an amount above zero.',
    note: 'Note',
    save: 'Move',
    saved: 'Money moved',
    failed: 'The transfer was not saved',
    noTargets: 'There is no other envelope to move money to.',
  },
});
