import { isWholeMonths, type Period } from '../lib/dates';
import { capitalize } from './numbers';
import { LOCALE_TAGS, type Locale } from './locale';

/**
 * A period as a heading: "Грудень 2026 р." for a month, "Жовтень – грудень 2026 р." for whole
 * months, "2026 р." for a calendar year, and "1–15 груд. 2026 р." for any other days.
 */
export function formatPeriod(period: Period, locale: Locale): string {
  const tag = LOCALE_TAGS[locale];
  const from = new Date(`${period.from}T12:00:00`);
  const to = new Date(`${period.to}T12:00:00`);
  if (!isWholeMonths(period)) {
    const days = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric' });
    return period.from === period.to ? days.format(from) : days.formatRange(from, to);
  }
  if (
    period.from.endsWith('-01-01') &&
    period.to.endsWith('-12-31') &&
    from.getFullYear() === to.getFullYear()
  ) {
    return yearOf(from, tag);
  }
  const months = new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric' });
  if (period.from.slice(0, 7) === period.to.slice(0, 7)) return capitalize(months.format(from));
  if (from.getFullYear() !== to.getFullYear()) return capitalize(months.formatRange(from, to));
  // One year: "Жовтень – грудень 2026 р.", not the year twice.
  const month = new Intl.DateTimeFormat(tag, { month: 'long' });
  const year = yearOf(to, tag);
  return capitalize(`${month.format(from)} – ${month.format(to)} ${year}`);
}

/** The year as the language writes it after a month: "2026 р.", "2026". */
function yearOf(date: Date, tag: string): string {
  const full = new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric' }).format(date);
  const month = new Intl.DateTimeFormat(tag, { month: 'long' }).format(date);
  return full.replace(month, '').trim();
}
