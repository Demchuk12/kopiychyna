/** Icons an envelope may take: Vadem's set, in the order the picker shows them. */
export const ENVELOPE_ICONS = [
  'tag',
  'package',
  'building',
  'credit-card',
  'heart-pulse',
  'rocket',
  'globe',
  'phone',
  'monitor',
  'users',
  'star',
  'shield',
  'activity',
  'calendar',
] as const;

/** How far back the app reads incomes, transfers and expenses: a year and the current month. */
export const HISTORY_MONTHS = 13;

/** The other person's change arrives as several row events; one reload answers them all. */
export const RELOAD_DELAY_MS = 250;
