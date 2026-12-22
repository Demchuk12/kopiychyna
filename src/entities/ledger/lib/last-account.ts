import { inDemo, readJson, writeJson } from '@shared/lib';

/** The demo's accounts must not become the real app's last one. */
const KEY = inDemo() ? 'kp.demo.lastAccount' : 'kp.lastAccount';

/** The account last paid from or into on this device: the next entry usually uses it too. */
export const readLastAccount = (): string | null => readJson<string>(KEY);
export const writeLastAccount = (id: string | null): void => writeJson(KEY, id);
