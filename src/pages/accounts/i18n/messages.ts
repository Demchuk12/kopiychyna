import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Рахунки',
    add: 'Додати рахунок',
    transfer: 'Переказ',
    edit: (name: string) => `Змінити «${name}»`,
    empty: 'Ще немає рахунків',
    emptyText:
      'Додайте карти, готівку й депозити — і буде видно, де саме лежать гроші. Конверти й далі кажуть, на що вони.',
    total: 'Усього на рахунках',
    inEnvelopes: 'У конвертах і нерозподілено',
    gap: (sum: string) =>
      `Різниця ${sum}: частину доходів чи витрат записано без рахунку, або початкові залишки не збігаються з конвертами.`,
    approx: 'За курсом НБУ на сьогодні',
    archived: 'В архіві',
    transfers: 'Перекази між рахунками',
    transfersEmpty: 'Переказів ще не було.',
    deleteTransfer: 'Видалити переказ',
    deleteTitle: 'Видалити переказ?',
    deleteText: 'Гроші повернуться на рахунок, з якого їх переклали.',
    delete: 'Видалити',
    cancel: 'Скасувати',
    deleteFailed: 'Переказ не видалено',
  },
  en: {
    title: 'Accounts',
    add: 'Add account',
    transfer: 'Transfer',
    edit: (name: string) => `Edit "${name}"`,
    empty: 'No accounts yet',
    emptyText:
      'Add cards, cash and deposits to see where the money actually lies. Envelopes still say what it is for.',
    total: 'Total on accounts',
    inEnvelopes: 'In envelopes and undistributed',
    gap: (sum: string) =>
      `A difference of ${sum}: some income or expenses were recorded without an account, or the starting balances differ from the envelopes.`,
    approx: "At today's NBU rate",
    archived: 'Archived',
    transfers: 'Transfers between accounts',
    transfersEmpty: 'No transfers yet.',
    deleteTransfer: 'Delete transfer',
    deleteTitle: 'Delete this transfer?',
    deleteText: 'The money returns to the account it left.',
    delete: 'Delete',
    cancel: 'Cancel',
    deleteFailed: 'The transfer was not deleted',
  },
});
