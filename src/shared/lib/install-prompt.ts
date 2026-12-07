import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';

/** Chromium's install event, which is not part of the standard DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * How a person installs the app from where they are:
 * - `prompt`: the browser's own install dialog, opened by a button (Chrome, Edge, Samsung Internet);
 * - `ios`: Safari's Share menu, "Add to Home Screen" (every iPhone and iPad browser);
 * - `in-app`: a messenger's built-in browser (Telegram, Instagram…), which cannot install at all;
 * - `menu`: another phone browser, from its own menu (Firefox, or Chrome before it is ready);
 * - `null`: already installed, or a desktop browser without an install dialog.
 */
export type InstallMode = 'prompt' | 'ios' | 'in-app' | 'menu' | null;

const IN_APP = /telegram|instagram|fban|fbav|fb_iab|line\/|micromessenger|; wv\)/i;

export function installMode(options: {
  userAgent: string;
  touchPoints: number;
  installed: boolean;
  canPrompt: boolean;
}): InstallMode {
  const { userAgent, touchPoints, installed, canPrompt } = options;
  if (installed) return null;
  if (IN_APP.test(userAgent)) return 'in-app';
  if (canPrompt) return 'prompt';
  // iPadOS presents itself as a Mac; only the touch screen gives it away.
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && touchPoints > 1)) {
    return 'ios';
  }
  return /android|mobile/i.test(userAgent) ? 'menu' : null;
}

/** Whether the app can be installed here, and how. Inject early: the browser announces it once. */
@Injectable({ providedIn: 'root' })
export class InstallPrompt {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly deferred = signal<BeforeInstallPromptEvent | null>(null);
  private readonly installed = signal(
    this.window?.matchMedia?.('(display-mode: standalone)').matches ?? false,
  );

  /** The browser has its own install dialog that a button can open. */
  readonly canPrompt = computed(() => this.deferred() !== null && !this.installed());
  readonly mode = computed(() =>
    installMode({
      userAgent: this.window?.navigator.userAgent ?? '',
      touchPoints: this.window?.navigator.maxTouchPoints ?? 0,
      installed: this.installed(),
      canPrompt: this.canPrompt(),
    }),
  );

  constructor() {
    this.window?.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.deferred.set(event as BeforeInstallPromptEvent);
    });
    this.window?.addEventListener('appinstalled', () => {
      this.deferred.set(null);
      this.installed.set(true);
    });
  }

  async install(): Promise<void> {
    const event = this.deferred();
    if (!event) return;
    await event.prompt();
    // An install event works only once, whatever the person answered.
    await event.userChoice;
    this.deferred.set(null);
  }
}
