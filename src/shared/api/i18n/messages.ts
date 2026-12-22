import { defineMessages } from '../../i18n';

/** What the database's short codes mean to a person. */
export const MESSAGES = defineMessages({
  uk: {
    codes: {
      demo_unavailable: 'У демо це не працює: увійдіть, щоб спробувати.',
      not_authorized: 'Увійдіть, щоб продовжити.',
      not_member: 'Ви ще не в спільному бюджеті.',
      already_member: 'Ви вже маєте спільний бюджет.',
      already_settled: 'Цей платіж уже записали або пропустили.',
      not_found: 'Запис не знайдено: можливо, його видалили.',
      notify_failed: 'Сервер сповіщень не відповів. Спробуйте пізніше.',
      invalid_name: 'Назва має містити від 1 до 60 символів.',
      invalid_display_name: "Ім'я має містити від 1 до 40 символів.",
      invalid_currency: 'Оберіть валюту.',
      invite_invalid: 'Запрошення недійсне: його вже використали або минув термін.',
      over_allocated: 'Не можна розподілити більше, ніж надійшло.',
      distribution_conversion_too_small:
        'Сума після обміну замала для розподілу з кількох надходжень.',
      currency_mismatch: 'Валюта не збігається з валютою джерела.',
      currency_locked: 'Валюту не можна змінити: через конверт чи рахунок уже проходили гроші.',
      invalid_owner: 'Власником рахунку може бути лише учасник бюджету.',
      no_rate: 'Немає курсу НБУ для цієї валюти. Спробуйте пізніше.',
      assistant_unconfigured: 'Помічника ще не налаштовано: на сервері немає ключа Gemini.',
      assistant_failed: 'Помічник зараз не відповідає. Спробуйте ще раз.',
      assistant_busy:
        'Gemini зараз перевантажений або вичерпано ліміт запитів. Спробуйте за хвилину.',
      rate_mismatch: 'В одній валюті сума має бути однаковою з обох боків.',
      invalid_household: 'Запис належить іншому бюджету.',
      forbidden: 'Немає доступу до цих даних.',
      network: "Немає зв'язку із сервером. Перевірте інтернет і спробуйте ще раз.",
    } as Record<string, string>,
    unknown: 'Щось пішло не так. Спробуйте ще раз.',
  },
  en: {
    codes: {
      demo_unavailable: 'This does not work in the demo: sign in to try it.',
      not_authorized: 'Sign in to continue.',
      not_member: 'You are not in a shared budget yet.',
      already_member: 'You already have a shared budget.',
      already_settled: 'This payment was already recorded or skipped.',
      not_found: 'Not found: it may have been deleted.',
      notify_failed: 'The notification server did not answer. Try again later.',
      invalid_name: 'The name must be 1 to 60 characters long.',
      invalid_display_name: 'The name must be 1 to 40 characters long.',
      invalid_currency: 'Choose a currency.',
      invite_invalid: 'This invite is no longer valid: it was used or has expired.',
      over_allocated: 'You cannot distribute more than came in.',
      distribution_conversion_too_small:
        'The converted amount is too small to split across multiple incomes.',
      currency_mismatch: "The currency does not match the source's currency.",
      currency_locked:
        'The currency cannot change: money has already moved through this envelope or account.',
      invalid_owner: 'Only a member of the budget can own an account.',
      no_rate: 'There is no NBU rate for this currency. Try again later.',
      assistant_unconfigured: 'The assistant is not set up yet: the server has no Gemini key.',
      assistant_failed: 'The assistant is not answering right now. Please try again.',
      assistant_busy: 'Gemini is overloaded or out of requests right now. Try again in a minute.',
      rate_mismatch: 'In one currency both sides must be the same amount.',
      invalid_household: 'This entry belongs to another budget.',
      forbidden: 'You have no access to this data.',
      network: 'Cannot reach the server. Check your connection and try again.',
    },
    unknown: 'Something went wrong. Please try again.',
  },
});
