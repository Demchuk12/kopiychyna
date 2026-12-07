import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '@entities/session';
import { PASSWORD_SIGN_IN, apiAction } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { MESSAGES } from '../../i18n/messages';

/** Google for real use; a password form where the local stack has no Google client. */
@Component({
  selector: 'kp-sign-in-panel',
  imports: [VdButton, VdField, VdInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './sign-in-panel.scss',
  templateUrl: './sign-in-panel.html',
})
export class SignInPanel {
  protected readonly t = injectMessages(MESSAGES);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly action = apiAction();

  /** Where to go once signed in, e.g. an invite link opened before signing in. */
  readonly returnTo = input('/');

  protected readonly passwordSignIn = PASSWORD_SIGN_IN;
  protected readonly busy = this.action.busy;

  protected google(): void {
    void this.action.run(() => this.session.signInWithGoogle(this.safeReturn()), {
      errorTitle: this.t().failed,
    });
  }

  protected async password(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const ok = await this.action.run(
      () =>
        this.session.signInWithPassword(String(data.get('email')), String(data.get('password'))),
      { errorTitle: this.t().failed },
    );
    if (ok) await this.router.navigateByUrl(this.safeReturn());
  }

  /** Only paths inside the app: a crafted link must not send the person elsewhere. */
  private safeReturn(): string {
    const target = this.returnTo();
    return target.startsWith('/') && !target.startsWith('//') ? target : '/';
  }
}
