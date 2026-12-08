import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EnvelopeIcon, Ledger, type EnvelopeWithBalance, type Template } from '@entities/ledger';
import { Membership, Session } from '@entities/session';
import { AppSettings } from '@features/app-settings';
import { InstallCard } from '@features/install-app';
import { EnvelopeDialog } from '@features/edit-envelope';
import { TemplateDialog } from '@features/edit-template';
import { InvitePanel } from '@features/invite-partner';
import { NotificationSettings, PushDevice } from '@features/manage-notifications';
import { apiAction } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { VdBadge } from '@vadem/ui/badge';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdField } from '@vadem/ui/field';
import { VdIcon } from '@vadem/ui/icon';
import { VdInput } from '@vadem/ui/input';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../i18n/messages';

@Component({
  selector: 'kp-settings-page',
  imports: [
    EnvelopeIcon,
    AppSettings,
    InstallCard,
    EnvelopeDialog,
    TemplateDialog,
    InvitePanel,
    NotificationSettings,
    VdBadge,
    VdButton,
    VD_CARD,
    VdField,
    VdIcon,
    VdInput,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './settings-page.scss',
  templateUrl: './settings-page.html',
})
export class SettingsPage {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly membership = inject(Membership);
  private readonly session = inject(Session);
  private readonly push = inject(PushDevice);
  private readonly ledger = inject(Ledger);
  private readonly router = inject(Router);
  private readonly toaster = inject(VdToaster);
  private readonly action = apiAction();

  protected readonly userId = computed(() => this.session.user()?.id);
  protected readonly envelopes = this.ledger.envelopes;
  protected readonly templates = this.ledger.templates;
  protected readonly busy = this.action.busy;

  protected readonly editingEnvelope = signal<EnvelopeWithBalance | null>(null);
  protected readonly envelopeOpen = signal(false);
  protected readonly editingTemplate = signal<Template | null>(null);
  protected readonly templateOpen = signal(false);

  protected editEnvelope(envelope: EnvelopeWithBalance | null): void {
    this.editingEnvelope.set(envelope);
    this.envelopeOpen.set(true);
  }

  protected editTemplate(template: Template | null): void {
    this.editingTemplate.set(template);
    this.templateOpen.set(true);
  }

  protected move(index: number, offset: number): void {
    const ids = this.envelopes().map((e) => e.id);
    const target = index + offset;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void this.action.run(() => this.ledger.reorder(ids), { errorTitle: this.t().failed });
  }

  protected async saveProfile(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const name = String(data.get('householdName') ?? '').trim();
    const displayName = String(data.get('displayName') ?? '').trim();
    const ok = await this.action.run(
      async () => {
        if (name !== this.membership.household()?.name) await this.membership.rename(name);
        if (displayName !== this.membership.me()?.displayName)
          await this.membership.setDisplayName(displayName);
      },
      { errorTitle: this.t().failed },
    );
    if (ok) this.toaster.success(this.t().saved);
  }

  protected async signOut(): Promise<void> {
    await this.push.forget();
    await this.session.signOut();
    await this.router.navigateByUrl('/login');
  }
}
