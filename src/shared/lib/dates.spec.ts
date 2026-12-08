import {
  daysBetween,
  inPeriod,
  isWholeMonths,
  monthPeriod,
  monthsBetween,
  monthsIn,
  monthsPeriod,
  shiftMonth,
} from './dates';

describe('dates', () => {
  it('moves across years', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('counts days and months', () => {
    expect(daysBetween('2026-03-28', '2026-04-02')).toBe(5);
    expect(monthsBetween('2026-12', '2027-06')).toBe(6);
  });

  it('spans whole months and lists the months a period touches', () => {
    expect(monthPeriod('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthsPeriod('2026-10', '2026-12')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(monthsIn({ from: '2026-11-15', to: '2027-01-03' })).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
    expect(inPeriod('2026-12-31', monthPeriod('2026-12'))).toBe(true);
    expect(inPeriod('2027-01-01', monthPeriod('2026-12'))).toBe(false);
    expect(isWholeMonths(monthsPeriod('2026-10', '2026-12'))).toBe(true);
    expect(isWholeMonths({ from: '2026-12-01', to: '2026-12-15' })).toBe(false);
  });
});
