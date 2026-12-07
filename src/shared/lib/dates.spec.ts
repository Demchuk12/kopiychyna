import { daysBetween, monthsBetween, shiftMonth } from './dates';

describe('dates', () => {
  it('moves across years', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('counts days and months', () => {
    expect(daysBetween('2026-03-28', '2026-04-02')).toBe(5);
    expect(monthsBetween('2026-12', '2027-06')).toBe(6);
  });
});
