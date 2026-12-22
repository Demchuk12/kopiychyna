import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SignInPanel } from '@features/sign-in';
import { injectMessages } from '@shared/i18n';
import { enterDemo } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../i18n/messages';

@Component({
  selector: 'kp-login-page',
  imports: [SignInPanel, VdButton, VD_CARD, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './login-page.scss',
  templateUrl: './login-page.html',
})
export class LoginPage {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly enterDemo = enterDemo;
  /** Query parameter set by the sign-in guard. */
  readonly returnTo = input<string | undefined>(undefined);
}
