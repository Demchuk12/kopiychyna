import { formatPeriod } from './period';

describe('formatPeriod', () => {
  it('names a month, whole months, a year and other days', () => {
    expect(formatPeriod({ from: '2026-12-01', to: '2026-12-31' }, 'uk')).toBe('Грудень 2026 р.');
    expect(formatPeriod({ from: '2026-10-01', to: '2026-12-31' }, 'uk')).toMatch(
      /^Жовтень\s–\sгрудень 2026 р\.$/,
    );
    expect(formatPeriod({ from: '2026-01-01', to: '2026-12-31' }, 'uk')).toBe('2026 р.');
    expect(formatPeriod({ from: '2026-12-01', to: '2026-12-15' }, 'uk')).toMatch(
      /^1\s?–\s?15 груд\. 2026\sр\.$/,
    );
    expect(formatPeriod({ from: '2026-12-01', to: '2026-12-31' }, 'en')).toBe('December 2026');
  });
});
