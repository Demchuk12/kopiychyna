import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { injectMessages } from '@shared/i18n';
import { InstallPrompt, Theme } from '@shared/lib';
import { VdToasterOutlet } from '@vadem/ui/toast';
import { AppUpdates } from './app-updates';
import { MESSAGES } from './i18n/messages';

@Component({
  selector: 'kp-root',
  imports: [RouterOutlet, VdToasterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App {
  protected readonly t = injectMessages(MESSAGES);

  constructor() {
    inject(AppUpdates).watch();
    // The browser announces installability once, possibly before the page that offers it opens.
    inject(InstallPrompt);
    inject(Theme);
  }
}
