import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core';
import { injectMessages } from '@shared/i18n';
import { InstallPrompt, storedSetting } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../../i18n/messages';

const DISMISSED_KEY = 'kp.installDismissed';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

/**
 * How to put the app on this device's home screen: the browser's own dialog where there is one,
 * the steps where there is not. Nothing once installed, or on a desktop browser that cannot.
 */
@Component({
  selector: 'kp-install-card',
  imports: [VdButton, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './install-card.scss',
  templateUrl: './install-card.html',
})
export class InstallCard {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly install = inject(InstallPrompt);
  /** On the overview: "Not now" hides it on this device; Settings always shows it. */
  readonly dismissible = input(false, { transform: booleanAttribute });

  private readonly dismissed = storedSetting(DISMISSED_KEY, isBoolean, false);
  protected readonly mode = computed(() =>
    this.dismissible() && this.dismissed.value() ? null : this.install.mode(),
  );

  protected dismiss(): void {
    this.dismissed.set(true);
  }
}
