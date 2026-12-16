import type { VdIconName } from '@vadem/ui/icon';
import type { AccountKind } from '../model/ledger.types';

/** Icons an envelope may take: Vadem's set, in the order the picker shows them. */
export const ENVELOPE_ICONS = [
  'tag',
  'package',
  'house',
  'car',
  'coffee',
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

/** Account kinds in the order forms offer them, with the icon each one shows. */
export const ACCOUNT_KINDS: readonly AccountKind[] = ['debit', 'cash', 'credit', 'deposit'];
export const ACCOUNT_ICONS: Record<AccountKind, VdIconName> = {
  cash: 'tag',
  debit: 'credit-card',
  credit: 'credit-card',
  deposit: 'lock',
};
