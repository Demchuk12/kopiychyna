import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    back: 'До доходів',
    poolTitle: 'Розподілити доступні кошти',
    notFound: 'Дохід не знайдено',
    notFoundText: 'Можливо, його видалили або він старший за рік.',
    received: (date: string, who: string) => (who ? `${date} · додав(ла) ${who}` : date),
    remaining: 'Ще не розподілено',
    done: 'Дохід повністю розподілено',
    doneText: 'Кожна гривня має свою роботу.',
    already: 'Уже розподілено',
    home: 'На огляд',
  },
  en: {
    back: 'Back to income',
    poolTitle: 'Distribute available funds',
    notFound: 'Income not found',
    notFoundText: 'It may have been deleted, or it is older than a year.',
    received: (date: string, who: string) => (who ? `${date} · by ${who}` : date),
    remaining: 'Still to distribute',
    done: 'Income fully distributed',
    doneText: 'Every hryvnia has a job.',
    already: 'Already distributed',
    home: 'Go to overview',
  },
});
