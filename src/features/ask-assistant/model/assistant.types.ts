/** One turn as Gemini keeps it. The app reads only text; the rest is sent back as it came. */
export interface AssistantContent {
  role: 'user' | 'model';
  parts: AssistantPart[];
}

export interface AssistantPart {
  text?: string;
  thought?: boolean;
  [key: string]: unknown;
}

/** An entry the assistant suggests; saved only when the person confirms it. Amounts in minor units. */
export type Proposal =
  | {
      id: string;
      kind: 'expense';
      envelopeId: string;
      envelope: string;
      accountId: string | null;
      account: string | null;
      amount: number;
      currency: string;
      date: string;
      note: string | null;
    }
  | {
      id: string;
      kind: 'income';
      amount: number;
      currency: string;
      source: string;
      accountId: string | null;
      account: string | null;
      date: string;
      note: string | null;
    }
  | {
      id: string;
      kind: 'distribution';
      incomeId: string;
      income: string;
      currency: string;
      lines: { envelopeId: string; envelope: string; currency: string; amount: number }[];
    };

export type ProposalStatus = 'pending' | 'saving' | 'saved' | 'dismissed' | 'failed';

export interface AssistantReply {
  added: AssistantContent[];
  proposals: Proposal[];
}

/** A line of the conversation as the person sees it. */
export interface ChatEntry {
  id: string;
  who: 'me' | 'assistant';
  text: string;
  proposals: Proposal[];
}
