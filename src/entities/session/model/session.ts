import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import type { User } from '@supabase/supabase-js';
import { ApiError, SUPABASE, check } from '@shared/api';

/** The signed-in person on this device. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly supabase = inject(SUPABASE);
  private readonly document = inject(DOCUMENT);

  readonly user = signal<User | null>(null);
  /** Resolves once the stored session (or a returning Google redirect) has been read. */
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.supabase.auth.getSession().then(({ data }) => {
      this.user.set(data.session?.user ?? null);
    });
    this.supabase.auth.onAuthStateChange((_, session) => this.user.set(session?.user ?? null));
  }

  /** Leaves the app for Google; it comes back to `returnTo` signed in. */
  async signInWithGoogle(returnTo = '/'): Promise<void> {
    const { error } = await this.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: new URL(returnTo, this.document.baseURI).href },
    });
    if (error) throw new ApiError('network');
  }

  /** Development and tests only: the local stack has no Google client. */
  async signInWithPassword(email: string, password: string): Promise<void> {
    const signIn = await this.supabase.auth.signInWithPassword({ email, password });
    if (!signIn.error) return;
    const signUp = await this.supabase.auth.signUp({ email, password });
    if (signUp.error) throw new ApiError('not_authorized');
  }

  async signOut(): Promise<void> {
    check(await this.supabase.auth.signOut());
  }

  /** A name to suggest when joining: the Google profile's, or the e-mail's local part. */
  suggestedName(): string {
    const user = this.user();
    const meta = user?.user_metadata as { full_name?: string; name?: string } | undefined;
    const name = meta?.full_name ?? meta?.name ?? user?.email?.split('@')[0] ?? '';
    return name.split(' ')[0].slice(0, 40);
  }
}
