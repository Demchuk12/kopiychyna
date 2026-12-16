import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EnvelopeRow, Ledger, figuresByEnvelope, type EnvelopeKind } from '@entities/ledger';
import { EnvelopeDialog } from '@features/edit-envelope';
import { injectMessages } from '@shared/i18n';
import { localDate, monthOf, monthPeriod } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../../i18n/messages';

/** The active envelopes, spending first, then savings. */
@Component({
  selector: 'kp-envelope-list',
  imports: [EnvelopeRow, EnvelopeDialog, VdButton, VD_CARD, VD_EMPTY_STATE, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './envelope-list.scss',
  templateUrl: './envelope-list.html',
})
export class EnvelopeList {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);

  protected readonly groups = computed(() => {
    const active = this.ledger.activeEnvelopes();
    return (['spending', 'saving'] as const).map((kind) => ({
      kind,
      envelopes: active.filter((e) => e.kind === kind),
    }));
  });
  protected readonly figures = computed(() =>
    figuresByEnvelope(
      monthPeriod(monthOf(localDate())),
      this.ledger.incomes(),
      this.ledger.allocations(),
      this.ledger.expenses(),
    ),
  );
  protected readonly empty = computed(() => this.ledger.activeEnvelopes().length === 0);

  protected readonly creating = signal(false);
  protected readonly newKind = signal<EnvelopeKind>('spending');

  protected create(kind: EnvelopeKind): void {
    this.newKind.set(kind);
    this.creating.set(true);
  }
}
