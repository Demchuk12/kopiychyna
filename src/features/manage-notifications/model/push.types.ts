export type PushTopic = 'recurring' | 'overspent' | 'partner_income';

export const PUSH_TOPICS: readonly PushTopic[] = ['recurring', 'overspent', 'partner_income'];

/**
 * Where this device stands: it cannot receive pushes, the browser refused them, they are off,
 * or on with the chosen topics.
 */
export type PushState = 'loading' | 'unsupported' | 'denied' | 'off' | 'on';
