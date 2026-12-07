import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EnvelopeCard, Ledger, type EnvelopeKind } from '@entities/ledger';
import { EnvelopeDialog } from '@features/edit-envelope';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../../i18n/messages';

/** The active envelopes, spending first, then savings. */
@Component({
  selector: 'kp-envelope-grid',
  imports: [EnvelopeCard, EnvelopeDialog, VdButton, VD_EMPTY_STATE, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './envelope-grid.scss',
  templateUrl: './envelope-grid.html',
})
export class EnvelopeGrid {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);

  protected readonly groups = computed(() => {
    const active = this.ledger.activeEnvelopes();
    return (['spending', 'saving'] as const).map((kind) => ({
      kind,
      envelopes: active.filter((e) => e.kind === kind),
    }));
  });
  protected readonly empty = computed(() => this.ledger.activeEnvelopes().length === 0);

  protected readonly creating = signal(false);
  protected readonly newKind = signal<EnvelopeKind>('spending');

  protected create(kind: EnvelopeKind): void {
    this.newKind.set(kind);
    this.creating.set(true);
  }
}
