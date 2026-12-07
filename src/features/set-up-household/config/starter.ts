import type { EnvelopeKind } from '@entities/ledger';

export interface StarterEnvelope {
  key: 'groceries' | 'utilities' | 'transport' | 'fun' | 'health' | 'cushion' | 'vacation';
  kind: EnvelopeKind;
  icon: string;
  hue: number;
  /** Share of a salary in the starter template; together 100. */
  percent: number;
}

/**
 * A first set of envelopes and a salary split close to 50/30/20: needs, wants, savings. Everything
 * can be renamed, changed or archived later.
 */
export const STARTER_ENVELOPES: readonly StarterEnvelope[] = [
  { key: 'groceries', kind: 'spending', icon: 'package', hue: 140, percent: 25 },
  { key: 'utilities', kind: 'spending', icon: 'building', hue: 220, percent: 15 },
  { key: 'transport', kind: 'spending', icon: 'globe', hue: 260, percent: 10 },
  { key: 'fun', kind: 'spending', icon: 'star', hue: 320, percent: 10 },
  { key: 'health', kind: 'spending', icon: 'heart-pulse', hue: 10, percent: 5 },
  { key: 'cushion', kind: 'saving', icon: 'shield', hue: 190, percent: 20 },
  { key: 'vacation', kind: 'saving', icon: 'rocket', hue: 80, percent: 15 },
];
