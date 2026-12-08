import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { apiAction } from '@shared/api';
import { I18n, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { VdBadge } from '@vadem/ui/badge';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { MESSAGES } from '../../i18n/messages';
import { AssistantChat } from '../../model/assistant-chat';
import type { Proposal } from '../../model/assistant.types';

/** An entry the assistant prepared: what it would save, and the person's yes or no. */
@Component({
  selector: 'kp-assistant-proposal',
  imports: [VdBadge, VdButton, VD_CARD],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './assistant-proposal.scss',
  templateUrl: './assistant-proposal.html',
})
export class AssistantProposal {
  protected readonly t = injectMessages(MESSAGES);
  private readonly chat = inject(AssistantChat);
  private readonly i18n = inject(I18n);
  protected readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly proposal = input.required<Proposal>();

  protected readonly status = computed(
    () => this.chat.statuses().get(this.proposal().id) ?? 'pending',
  );
  protected readonly open = computed(
    () => this.status() === 'pending' || this.status() === 'failed',
  );
  protected readonly total = computed(() => {
    const p = this.proposal();
    return p.kind === 'distribution' ? p.lines.reduce((sum, line) => sum + line.amount, 0) : 0;
  });

  protected day(date: string): string {
    return new Intl.DateTimeFormat(this.i18n.tag(), { day: 'numeric', month: 'long' }).format(
      new Date(`${date}T12:00:00`),
    );
  }

  protected details(parts: (string | null)[]): string {
    return parts.filter(Boolean).join(' · ');
  }

  protected confirm(): void {
    void this.action.run(() => this.chat.confirm(this.proposal()), { errorTitle: this.t().failed });
  }

  protected dismiss(): void {
    this.chat.dismiss(this.proposal());
  }
}
