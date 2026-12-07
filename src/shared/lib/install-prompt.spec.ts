import { TestBed } from '@angular/core/testing';
import { InstallPrompt, installMode } from './install-prompt';

function announce() {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: string }>;
  };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome: 'dismissed' });
  window.dispatchEvent(event);
  return event;
}

describe('InstallPrompt', () => {
  it('offers nothing until the browser announces it', () => {
    expect(TestBed.inject(InstallPrompt).canPrompt()).toBe(false);
  });

  it('keeps the event from the browser mini-bar and opens it on request, once', async () => {
    const prompt = TestBed.inject(InstallPrompt);
    const event = announce();
    expect(event.defaultPrevented).toBe(true);
    expect(prompt.canPrompt()).toBe(true);

    await prompt.install();
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(prompt.canPrompt()).toBe(false);
  });

  it('stops offering after the app is installed', () => {
    const prompt = TestBed.inject(InstallPrompt);
    announce();
    window.dispatchEvent(new Event('appinstalled'));
    expect(prompt.canPrompt()).toBe(false);
    expect(prompt.mode()).toBeNull();
  });

  it('picks the way to install for each browser', () => {
    const at = (userAgent: string, extra: Partial<Parameters<typeof installMode>[0]> = {}) =>
      installMode({ userAgent, touchPoints: 0, installed: false, canPrompt: false, ...extra });
    const chromeAndroid =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
    const iphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1';
    const ipad =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';
    const desktop = 'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/133.0';

    expect(at(chromeAndroid, { canPrompt: true })).toBe('prompt');
    expect(at(chromeAndroid)).toBe('menu');
    expect(at(iphone)).toBe('ios');
    expect(at(ipad, { touchPoints: 5 })).toBe('ios');
    expect(at(ipad)).toBeNull();
    expect(at(desktop)).toBeNull();
    expect(at(`${iphone} Telegram-iOS`)).toBe('in-app');
    expect(at(chromeAndroid.replace('Pixel 8)', 'Pixel 8; wv)'))).toBe('in-app');
    expect(at(iphone, { installed: true })).toBeNull();
  });
});
