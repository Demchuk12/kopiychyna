import {
  DOCUMENT,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ApiError, injectErrorText } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { VD_ALERT } from '@vadem/ui/alert';
import { VdButton } from '@vadem/ui/button';
import { VdIcon } from '@vadem/ui/icon';
import { VdInput } from '@vadem/ui/input';
import { MESSAGES } from '../../i18n/messages';
import { AssistantChat as AssistantChatModel } from '../../model/assistant-chat';
import { AssistantProposal } from '../assistant-proposal/assistant-proposal';

/** The conversation: messages, the entries the assistant prepared, and the box to write in. */
@Component({
  selector: 'kp-assistant-chat',
  imports: [AssistantProposal, VD_ALERT, VdButton, VdIcon, VdInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './assistant-chat.scss',
  templateUrl: './assistant-chat.html',
})
export class AssistantChatPanel {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly chat = inject(AssistantChatModel);
  private readonly errorText = injectErrorText();

  protected readonly draft = signal('');
  protected readonly error = computed(() => {
    const code = this.chat.error();
    return code ? this.errorText(new ApiError(code)) : null;
  });

  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');
  private readonly document = inject(DOCUMENT);

  constructor() {
    // Each new line of the conversation scrolls into view.
    afterRenderEffect({
      write: () => {
        this.chat.entries();
        this.chat.busy();
        // To the very bottom: the box to write in stays pinned over the end of the log.
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.document.defaultView?.scrollTo({
          top: this.document.documentElement.scrollHeight,
          behavior: reduce ? 'auto' : 'smooth',
        });
      },
    });
  }

  protected async send(text = this.draft()): Promise<void> {
    if (!text.trim()) return;
    this.draft.set('');
    const sent = await this.chat.send(text);
    if (!sent) this.draft.set(text);
    this.field().nativeElement.focus();
  }

  protected keydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      void this.send();
    }
  }
}
