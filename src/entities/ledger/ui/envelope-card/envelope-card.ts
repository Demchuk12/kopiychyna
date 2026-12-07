import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VD_CARD } from '@vadem/ui/card';
import { VdProgress } from '@vadem/ui/progress';
import { MESSAGES } from '../../i18n/messages';
import type { EnvelopeWithBalance } from '../../model/ledger.types';
import { EnvelopeIcon } from '../envelope-icon/envelope-icon';

/** An envelope at a glance; the whole card opens it. */
@Component({
  selector: 'kp-envelope-card',
  imports: [RouterLink, VD_CARD, VdProgress, EnvelopeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './envelope-card.scss',
  templateUrl: './envelope-card.html',
})
export class EnvelopeCard {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly money = injectMoneyFormat();
  readonly envelope = input.required<EnvelopeWithBalance>();

  protected readonly goal = computed(() => {
    const { targetAmount, balance } = this.envelope();
    return targetAmount ? Math.max(0, Math.min(balance, targetAmount)) / targetAmount : null;
  });
}
