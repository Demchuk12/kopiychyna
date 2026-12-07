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
