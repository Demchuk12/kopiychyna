import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdCopyButton } from '@vadem/ui/copy-button';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../../i18n/messages';

/** A one-time code and link that brings the partner into the household. */
@Component({
  selector: 'kp-invite-panel',
  imports: [VdButton, VdCopyButton, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './invite-panel.scss',
  templateUrl: './invite-panel.html',
})
export class InvitePanel {
  protected readonly t = injectMessages(MESSAGES);
  private readonly membership = inject(Membership);
  private readonly document = inject(DOCUMENT);
  private readonly action = apiAction();

  protected readonly code = signal<string | null>(null);
  protected readonly link = computed(() => {
    const code = this.code();
    return code ? new URL(`join/${code}`, this.document.baseURI).href : '';
  });
  protected readonly canShare = typeof this.document.defaultView?.navigator.share === 'function';
  protected readonly busy = this.action.busy;

  protected create(): void {
    void this.action.run(async () => this.code.set(await this.membership.createInvite()), {
      errorTitle: this.t().failed,
    });
  }

  protected share(): void {
    void this.document.defaultView?.navigator
      .share({ title: this.t().shareText, text: this.t().shareText, url: this.link() })
      .catch(() => undefined);
  }
}
