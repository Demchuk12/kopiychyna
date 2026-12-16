import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VdProgress } from '@vadem/ui/progress';
import { MESSAGES } from '../../i18n/messages';
import type { EnvelopeFigures } from '../../lib/plan';
import type { EnvelopeWithBalance } from '../../model/ledger.types';
import { EnvelopeIcon } from '../envelope-icon/envelope-icon';

const NOTHING: EnvelopeFigures = { planned: 0, spent: 0 };

/** An envelope in a list: what is left, and how far its month or its goal has come. */
@Component({
  selector: 'kp-envelope-row',
  imports: [RouterLink, VdProgress, EnvelopeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './envelope-row.scss',
  templateUrl: './envelope-row.html',
})
export class EnvelopeRow {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly money = injectMoneyFormat();
  readonly envelope = input.required<EnvelopeWithBalance>();
  /** This month's figures, in the envelope's currency. */
  readonly figures = input(NOTHING, {
    transform: (value: EnvelopeFigures | undefined) => value ?? NOTHING,
  });

  protected readonly goal = computed(() => {
    const { targetAmount, balance } = this.envelope();
    return targetAmount ? Math.max(0, Math.min(balance, targetAmount)) / targetAmount : null;
  });
  protected readonly used = computed(() => {
    const { planned, spent } = this.figures();
    return planned > 0 ? Math.min(1, spent / planned) : 0;
  });
}
