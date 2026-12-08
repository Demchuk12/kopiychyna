import { injectMessages } from '../i18n';
import { MESSAGES } from './i18n/messages';

/** A failure reported by an RPC function (its short code) or by the network. */
export class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'ApiError';
  }
}

export function errorMessage(error: unknown, texts: (typeof MESSAGES)['uk']): string {
  return (error instanceof ApiError && texts.codes[error.code]) || texts.unknown;
}

/** Turns a failure into the sentence to show, in the current language. Injection context. */
export function injectErrorText(): (error: unknown) => string {
  const t = injectMessages(MESSAGES);
  return (error) => errorMessage(error, t());
}
