import { Injectable, inject } from '@angular/core';
import { ApiError, SUPABASE } from '@shared/api';
import type { AssistantContent, AssistantReply } from '../model/assistant.types';

/** The `assistant` edge function: Gemini with read access to the caller's own budget. */
@Injectable({ providedIn: 'root' })
export class AssistantApi {
  private readonly supabase = inject(SUPABASE);

  async ask(
    message: string,
    history: readonly AssistantContent[],
    locale: string,
    today: string,
  ): Promise<AssistantReply> {
    const { data, error } = await this.supabase.functions.invoke<AssistantReply>('assistant', {
      body: { message, history, locale, today },
    });
    if (error) {
      // The function answers with { code }; anything else is the network or the platform.
      const context = (error as { context?: unknown }).context;
      let code = 'network';
      if (context instanceof Response) {
        const body = (await context.json().catch(() => null)) as { code?: string } | null;
        code = body?.code ?? 'assistant_failed';
      }
      throw new ApiError(code);
    }
    if (!data) throw new ApiError('assistant_failed');
    return data;
  }
}
