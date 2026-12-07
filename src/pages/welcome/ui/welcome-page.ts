import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Membership, Session } from '@entities/session';
import { CreateHouseholdForm, JoinHouseholdForm } from '@features/set-up-household';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { MESSAGES } from '../i18n/messages';

/** First steps: create a household, or join one; an invite link puts joining first. */
@Component({
  selector: 'kp-welcome-page',
  imports: [RouterLink, CreateHouseholdForm, JoinHouseholdForm, VdButton, VD_CARD],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './welcome-page.scss',
  templateUrl: './welcome-page.html',
})
export class WelcomePage {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly membership = inject(Membership);
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  /** Route parameter of /join/:code. */
  readonly code = input<string | undefined>(undefined);

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/login');
  }
}
