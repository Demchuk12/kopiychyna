import { inject, type EnvironmentProviders, type Provider } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { SUPABASE } from '@shared/api';
import { I18n } from '@shared/i18n';
import { demoBooks } from './demo-books';
import { createDemoClient } from './demo-client';

/**
 * Replaces the server with invented books. No service worker either: turning notifications off in
 * the demo would otherwise unsubscribe the device of someone who really uses the app.
 */
export const demoProviders: (Provider | EnvironmentProviders)[] = [
  {
    provide: SUPABASE,
    useFactory: () => createDemoClient(demoBooks(inject(I18n).locale())),
  },
  provideServiceWorker('ngsw-worker.js', { enabled: false }),
];
