import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    label: 'Видалити запис',
    title: 'Видалити запис?',
    text: {
      expense: 'Витрата зникне, а гроші повернуться в конверт.',
      income: 'Дохід зникне разом з усім, що з нього розподілено по конвертах.',
      allocation: 'Гроші повернуться туди, звідки їх переклали.',
    },
    confirm: 'Видалити',
    cancel: 'Скасувати',
    failed: 'Запис не видалено',
  },
  en: {
    label: 'Delete entry',
    title: 'Delete this entry?',
    text: {
      expense: 'The expense disappears and the money returns to its envelope.',
      income: 'The income disappears together with everything distributed from it.',
      allocation: 'The money returns to where it came from.',
    },
    confirm: 'Delete',
    cancel: 'Cancel',
    failed: 'The entry was not deleted',
  },
});
