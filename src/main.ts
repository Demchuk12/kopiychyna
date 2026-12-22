import { mergeApplicationConfig } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { inDemo } from '@shared/lib';
import { appConfig } from './app/app.config';
import { App } from './app/app';

/** The demo's books are a separate chunk, loaded only by those who open it. */
async function config() {
  if (!inDemo()) return appConfig;
  const { demoProviders } = await import('./app/demo');
  return mergeApplicationConfig(appConfig, { providers: demoProviders });
}

config()
  .then((merged) => bootstrapApplication(App, merged))
  .catch((err) => console.error(err));
