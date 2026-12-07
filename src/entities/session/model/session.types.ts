export interface Household {
  id: string;
  name: string;
  baseCurrency: string;
}

export interface Member {
  userId: string;
  displayName: string;
  role: 'owner' | 'member';
}

/** Where the signed-in person stands: still loading, without a household, or in one. */
export type MembershipState = 'loading' | 'none' | 'ready';
