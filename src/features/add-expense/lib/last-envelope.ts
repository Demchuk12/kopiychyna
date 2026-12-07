import { readJson, writeJson } from '@shared/lib';

const KEY = 'kp.lastExpenseEnvelope';

/** The envelope of the last expense on this device: the next one usually goes there too. */
export const readLastEnvelope = (): string | null => readJson<string>(KEY);
export const writeLastEnvelope = (id: string): void => writeJson(KEY, id);
