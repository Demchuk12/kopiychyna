/**
 * The demo: the whole app on invented books kept in memory (`app/demo`), without an account.
 * The mark lives in sessionStorage, so it belongs to one tab: other tabs and a real signed-in
 * session are left alone. Entering and leaving reload the app, because it picks its data source
 * once, at start.
 */
const KEY = 'kp.demo';

export function inDemo(): boolean {
  try {
    return sessionStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function enterDemo(): void {
  sessionStorage.setItem(KEY, '1');
  location.assign('/');
}

export function leaveDemo(): void {
  sessionStorage.removeItem(KEY);
  location.assign('/login');
}
