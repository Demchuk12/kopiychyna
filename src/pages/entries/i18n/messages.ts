import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Записи',
    search: 'Пошук записів',
    placeholder: 'Конверт, нотатка, джерело або сума',
    kind: 'Які записи показати',
    kinds: { all: 'Усі', expense: 'Витрати', income: 'Доходи', allocation: 'Перекази' },
    more: 'Показати ще',
    notFound: 'Нічого не знайдено',
    notFoundText: 'Змініть запит або тип записів. Тут видно записи за останній рік.',
  },
  en: {
    title: 'Entries',
    search: 'Search entries',
    placeholder: 'Envelope, note, source or amount',
    kind: 'Which entries to show',
    kinds: { all: 'All', expense: 'Expenses', income: 'Income', allocation: 'Transfers' },
    more: 'Show more',
    notFound: 'Nothing found',
    notFoundText: 'Change the query or the kind of entries. The last year is shown here.',
  },
});
