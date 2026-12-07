import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    create: {
      name: 'Назва бюджету',
      defaultName: 'Наш бюджет',
      yourName: "Ваше ім'я",
      currency: 'Основна валюта',
      starter: 'Додати стартові конверти й шаблон розподілу зарплати',
      submit: 'Створити',
      failed: 'Бюджет не створено',
    },
    join: {
      code: 'Код запрошення',
      yourName: "Ваше ім'я",
      submit: 'Приєднатися',
      failed: 'Не вдалося приєднатися',
    },
    starter: {
      groceries: 'Продукти',
      utilities: 'Комуналка',
      transport: 'Транспорт',
      fun: 'Кафе й розваги',
      health: "Здоров'я",
      cushion: 'Подушка безпеки',
      vacation: 'Відпустка',
      template: 'Зарплата',
    },
  },
  en: {
    create: {
      name: 'Budget name',
      defaultName: 'Our budget',
      yourName: 'Your name',
      currency: 'Main currency',
      starter: 'Add starter envelopes and a salary split template',
      submit: 'Create',
      failed: 'The budget was not created',
    },
    join: {
      code: 'Invite code',
      yourName: 'Your name',
      submit: 'Join',
      failed: 'Could not join',
    },
    starter: {
      groceries: 'Groceries',
      utilities: 'Utilities',
      transport: 'Transport',
      fun: 'Eating out & fun',
      health: 'Health',
      cushion: 'Emergency fund',
      vacation: 'Vacation',
      template: 'Salary',
    },
  },
});
