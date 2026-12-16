import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    back: 'До доходів',
    poolTitle: 'Розподілити доступні кошти',
    notFound: 'Дохід не знайдено',
    notFoundText: 'Можливо, його видалили або він старший за рік.',
    received: (date: string, who: string) => (who ? `${date} · ${who}` : date),
    remaining: 'Ще не розподілено',
    done: 'Дохід повністю розподілено',
    already: 'Уже розподілено',
    home: 'На огляд',
    leave: {
      title: 'Вийти без збереження?',
      text: 'Введені суми не збережуться.',
      confirm: 'Вийти',
      stay: 'Залишитися',
    },
  },
  en: {
    back: 'Back to income',
    poolTitle: 'Distribute available funds',
    notFound: 'Income not found',
    notFoundText: 'It may have been deleted, or it is older than a year.',
    received: (date: string, who: string) => (who ? `${date} · ${who}` : date),
    remaining: 'Still to distribute',
    done: 'Income fully distributed',
    already: 'Already distributed',
    home: 'Go to overview',
    leave: {
      title: 'Leave without saving?',
      text: 'The amounts you entered will be lost.',
      confirm: 'Leave',
      stay: 'Stay',
    },
  },
});
