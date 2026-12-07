import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Membership, Session } from '@entities/session';
import { apiAction } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { MESSAGES } from '../../i18n/messages';

@Component({
  selector: 'kp-join-household-form',
  imports: [VdButton, VdField, VdInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../form.scss',
  templateUrl: './join-household-form.html',
})
export class JoinHouseholdForm {
  protected readonly t = injectMessages(MESSAGES);
  private readonly membership = inject(Membership);
  private readonly router = inject(Router);
  private readonly action = apiAction();

  /** From an invite link. */
  readonly code = input<string | undefined>(undefined);

  protected readonly suggestedName = inject(Session).suggestedName();
  protected readonly busy = this.action.busy;

  protected async join(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const ok = await this.action.run(
      () =>
        this.membership.join(
          String(data.get('code') ?? '').trim(),
          String(data.get('displayName') ?? '').trim(),
        ),
      { errorTitle: this.t().join.failed },
    );
    if (ok) await this.router.navigateByUrl('/');
  }
}
