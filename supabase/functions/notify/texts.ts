// What the notifications say, in the language each device chose.

export type Locale = 'uk' | 'en';

export interface Due {
  name: string;
  amount: number;
  currency: string;
  overdue: boolean;
}

/** A sum in minor units as people read it: "12 000 ₴", "$40.50". */
export function money(minor: number, currency: string, locale: Locale): string {
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  const major = minor / 10 ** digits;
  return new Intl.NumberFormat(locale === 'uk' ? 'uk-UA' : 'en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Number.isInteger(major) ? 0 : digits,
    maximumFractionDigits: digits,
  }).format(major);
}

export const TEXTS = {
  uk: {
    dueTitle: (items: Due[]) =>
      items.length === 1 ? `Платіж: ${items[0].name}` : `Регулярні платежі: ${items.length}`,
    dueBody: (items: Due[], locale: Locale) =>
      items
        .map(
          (d) => `${d.name} — ${money(d.amount, d.currency, locale)}${d.overdue ? ' (прострочено)' : ''}`,
        )
        .join(', ') + '. Відкрийте, щоб записати або пропустити.',
    overspentTitle: (envelope: string) => `Конверт «${envelope}» у мінусі`,
    overspentBody: (balance: string) =>
      `Баланс ${balance}. Перекиньте гроші з іншого конверта.`,
    incomeTitle: (sum: string) => `Новий дохід: ${sum}`,
    incomeBody: (who: string, source: string) =>
      `${who}: «${source}». Розкладіть його по конвертах.`,
    testTitle: 'Сповіщення працюють',
    testBody: 'Так виглядатимуть нагадування Копійчини.',
  },
  en: {
    dueTitle: (items: Due[]) =>
      items.length === 1 ? `Payment: ${items[0].name}` : `Recurring payments: ${items.length}`,
    dueBody: (items: Due[], locale: Locale) =>
      items
        .map((d) => `${d.name} — ${money(d.amount, d.currency, locale)}${d.overdue ? ' (overdue)' : ''}`)
        .join(', ') + '. Open the app to record or skip.',
    overspentTitle: (envelope: string) => `"${envelope}" is in the red`,
    overspentBody: (balance: string) => `Balance ${balance}. Move money from another envelope.`,
    incomeTitle: (sum: string) => `New income: ${sum}`,
    incomeBody: (who: string, source: string) =>
      `${who}: "${source}". Put it into envelopes.`,
    testTitle: 'Notifications work',
    testBody: 'This is how Kopiychyna reminders will look.',
  },
};
