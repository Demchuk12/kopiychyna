import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AssistantChat, AssistantChatPanel } from '@features/ask-assistant';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../i18n/messages';

@Component({
  selector: 'kp-assistant-page',
  imports: [AssistantChatPanel, VdButton, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './assistant-page.scss',
  templateUrl: './assistant-page.html',
})
export class AssistantPage {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly chat = inject(AssistantChat);
}
