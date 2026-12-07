import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Ledger, type EnvelopeDraft } from '@entities/ledger';
import { Membership, Session } from '@entities/session';
import { apiAction } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { CURRENCIES } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdCheckbox } from '@vadem/ui/checkbox';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { STARTER_ENVELOPES } from '../../config/starter';
import { MESSAGES } from '../../i18n/messages';

@Component({
  selector: 'kp-create-household-form',
  imports: [VdButton, VdCheckbox, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../form.scss',
  templateUrl: './create-household-form.html',
})
export class CreateHouseholdForm {
  protected readonly t = injectMessages(MESSAGES);
  private readonly membership = inject(Membership);
  private readonly session = inject(Session);
  private readonly ledger = inject(Ledger);
  private readonly router = inject(Router);
  private readonly action = apiAction();

  protected readonly currencies = CURRENCIES;
  protected readonly currency = signal<string>('UAH');
  protected readonly suggestedName = this.session.suggestedName();
  protected readonly busy = this.action.busy;

  protected async create(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const name = String(data.get('name') ?? '').trim();
    const displayName = String(data.get('displayName') ?? '').trim();
    const starter = data.get('starter') !== null;
    const currency = this.currency();

    const ok = await this.action.run(
      async () => {
        const householdId = await this.membership.create(name, displayName, currency);
        const userId = this.session.user()?.id;
        if (!starter || !userId) return;
        this.ledger.connect(householdId, userId);
        await this.seed(currency);
      },
      { errorTitle: this.t().create.failed },
    );
    if (ok) await this.router.navigateByUrl('/');
  }

  /** Starter envelopes and the salary template that splits income between them. */
  private async seed(currency: string): Promise<void> {
    const names = this.t().starter;
    const drafts: EnvelopeDraft[] = STARTER_ENVELOPES.map((starter, sort) => ({
      id: crypto.randomUUID(),
      name: names[starter.key],
      kind: starter.kind,
      currency,
      icon: starter.icon,
      color: starter.hue,
      targetAmount: null,
      targetDate: null,
      sort,
    }));
    await this.ledger.addEnvelopes(drafts);
    await this.ledger.saveTemplate({
      id: crypto.randomUUID(),
      name: names.template,
      items: STARTER_ENVELOPES.map((starter, i) => ({
        envelopeId: drafts[i].id,
        percent: starter.percent,
        fixedAmount: null,
      })),
    });
  }
}
