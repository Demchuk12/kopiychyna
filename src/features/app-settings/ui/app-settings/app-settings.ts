import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18n, LOCALES, injectMessages } from '@shared/i18n';
import { InstallPrompt, THEMES, Theme } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdIcon } from '@vadem/ui/icon';
import { VdSegment, VdSegmented } from '@vadem/ui/segmented';
import { MESSAGES } from '../../i18n/messages';

/** This device's language, theme and installation. */
@Component({
  selector: 'kp-app-settings',
  imports: [VdButton, VdIcon, VdSegment, VdSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app-settings.scss',
  templateUrl: './app-settings.html',
})
export class AppSettings {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly i18n = inject(I18n);
  protected readonly theme = inject(Theme);
  protected readonly install = inject(InstallPrompt);

  protected readonly locales = LOCALES;
  protected readonly themes = THEMES;
}
