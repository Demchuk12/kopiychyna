import { formatMoney } from '../i18n/money';
import { convert, toMinor, total } from './money';

describe('money', () => {
  it('keeps typed sums exact in minor units', () => {
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(toMinor(1234.56)).toBe(123_456);
  });

  it('converts through the hryvnia', () => {
    const rates = { UAH: 1, USD: 40, EUR: 44 };
    expect(convert(1000, 'USD', 'EUR', rates)).toBe(909);
    expect(convert(1000, 'USD', 'USD', rates)).toBe(1000);
    expect(convert(1000, 'USD', 'XYZ', rates)).toBeNull();
    expect(
      total(
        [
          { amount: 100, currency: 'USD' },
          { amount: 5, currency: 'XYZ' },
        ],
        'UAH',
        rates,
      ),
    ).toEqual({ amount: 4000, complete: false });
  });

  it('writes money the way each language does', () => {
    expect(formatMoney(123_400, 'UAH', 'uk').replace(/\s/g, ' ')).toBe('1 234 ₴');
    expect(formatMoney(-1050, 'USD', 'en')).toBe('−$10.50');
  });
});
