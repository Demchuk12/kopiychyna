/** A date as the database stores it (YYYY-MM-DD), in the device's time zone. */
export function localDate(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "2026-12" of a YYYY-MM-DD date. */
export const monthOf = (date: string): string => date.slice(0, 7);

/** The month `offset` months from the month of `from`, as "YYYY-MM". */
export function shiftMonth(month: string, offset: number): string {
  const [year, index] = month.split('-').map(Number);
  const date = new Date(year, index - 1 + offset, 1);
  return localDate(date).slice(0, 7);
}

/** Whole days from `from` to `to` (YYYY-MM-DD), ignoring daylight saving shifts. */
export function daysBetween(from: string, to: string): number {
  const utc = (text: string) => {
    const [y, m, d] = text.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** Calendar months from one month to another, partial months counting as whole. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

/** A span of days, both ends included, as YYYY-MM-DD. */
export interface Period {
  from: string;
  to: string;
}

/** The last day of a "YYYY-MM" month. */
function lastDay(month: string): string {
  const [year, index] = month.split('-').map(Number);
  return localDate(new Date(year, index, 0));
}

/** The whole of a "YYYY-MM" month. */
export function monthPeriod(month: string): Period {
  return { from: `${month}-01`, to: lastDay(month) };
}

/** Whole months from the month of `from` through the month of `to` (`to` inclusive). */
export function monthsPeriod(from: string, to: string): Period {
  return { from: `${from}-01`, to: lastDay(to) };
}

/** Whether a YYYY-MM-DD date falls in the period. */
export const inPeriod = (date: string, period: Period): boolean =>
  date >= period.from && date <= period.to;

/** Every "YYYY-MM" month the period touches, in order. */
export function monthsIn(period: Period): string[] {
  const last = monthOf(period.to);
  const months: string[] = [];
  for (let m = monthOf(period.from); m <= last; m = shiftMonth(m, 1)) months.push(m);
  return months;
}

/** Whether the period starts on the first of a month and ends on the last day of one. */
export function isWholeMonths(period: Period): boolean {
  return period.from.endsWith('-01') && period.to === lastDay(monthOf(period.to));
}
