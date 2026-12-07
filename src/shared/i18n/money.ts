import { inject } from '@angular/core';
import { I18n } from './i18n';
import { LOCALE_TAGS, type Locale } from './locale';
import { parseNumber } from './numbers';

const formats = new Map<string, Intl.NumberFormat>();

function formatOf(locale: Locale, currency: string, cents: boolean): Intl.NumberFormat {
  const key = `${locale}:${currency}:${cents}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(LOCALE_TAGS[locale], {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: cents ? 2 : 0,
      maximumFractionDigits: cents ? 2 : 0,
    });
    formats.set(key, format);
  }
  return format;
}

/**
 * A sum of minor units as the language writes money: "1 234 ₴", "$12.50". Kopiyky show only when
 * there are some, which keeps the usual round sums short. Typographic minus.
 */
export function formatMoney(minor: number, currency: string, locale: Locale): string {
  return formatOf(locale, currency, minor % 100 !== 0)
    .format(minor / 100)
    .replace('-', '−');
}

/** Money in the app's language. Injection context; the language is read when called. */
export function injectMoneyFormat(): (minor: number, currency: string) => string {
  const { locale } = inject(I18n);
  return (minor, currency) => formatMoney(minor, currency, locale());
}

/** A positive sum as typed ("1 234,50"), in minor units; null when it is not one. */
export function parseMoney(text: string, locale: Locale): number | null {
  const value = parseNumber(text.replace(/[₴$€£]|zł|грн/giu, ''), locale);
  if (value === null || value <= 0 || value >= 1e12) return null;
  return Math.round(value * 100);
}

/** Minor units as a person would type them back into a field: "1234,5" in Ukrainian. */
export function moneyInputValue(minor: number, locale: Locale): string {
  const text = String(minor / 100);
  return locale === 'uk' ? text.replace('.', ',') : text;
}

/** "₴", "$", "zł": the sign a sum field is labelled with. */
export function currencySymbol(currency: string, locale: Locale): string {
  return (
    formatOf(locale, currency, false)
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? currency
  );
}
