import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { SUPABASE, check, unwrap } from '@shared/api';
import { Session } from './session';
import type { Household, Member, MembershipState } from './session.types';

interface HouseholdRow {
  id: string;
  name: string;
  base_currency: string;
}

interface MemberRow {
  user_id: string;
  display_name: string;
  role: 'owner' | 'member';
}

/** The household of the signed-in person and who else is in it. */
@Injectable({ providedIn: 'root' })
export class Membership {
  private readonly supabase = inject(SUPABASE);
  private readonly session = inject(Session);

  readonly state = signal<MembershipState>('loading');
  readonly household = signal<Household | null>(null);
  readonly members = signal<readonly Member[]>([]);
  readonly me = computed(() =>
    this.members().find((member) => member.userId === this.session.user()?.id),
  );

  private loading: Promise<void> | null = null;
  private channel: RealtimeChannel | null = null;

  constructor() {
    // A different person on the device starts from nothing.
    effect(() => {
      const userId = this.session.user()?.id;
      untracked(() => {
        this.follow(null);
        this.household.set(null);
        this.members.set([]);
        this.state.set('loading');
        this.loading = null;
        if (userId) void this.load();
      });
    });
  }

  /** A partner joining or renaming shows up at once on the other device. */
  private follow(householdId: string | null): void {
    if (this.channel?.topic === `realtime:members:${householdId}`) return;
    if (this.channel) void this.supabase.removeChannel(this.channel);
    this.channel = null;
    if (!householdId) return;
    this.channel = this.supabase
      .channel(`members:${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_members',
          filter: `household_id=eq.${householdId}`,
        },
        () => void this.load(),
      )
      .subscribe();
  }

  /** Resolves when the state is known. Guards wait on it. */
  async whenKnown(): Promise<MembershipState> {
    await this.session.ready;
    if (!this.session.user()) return 'none';
    await (this.loading ?? this.load());
    return this.state();
  }

  load(): Promise<void> {
    this.loading = (async () => {
      const households = unwrap<HouseholdRow[]>(
        await this.supabase.from('households').select('id, name, base_currency'),
      );
      const row = households[0];
      if (!row) {
        this.household.set(null);
        this.members.set([]);
        this.state.set('none');
        return;
      }
      const members = unwrap<MemberRow[]>(
        await this.supabase
          .from('household_members')
          .select('user_id, display_name, role')
          .order('joined_at'),
      );
      this.household.set({ id: row.id, name: row.name, baseCurrency: row.base_currency });
      this.follow(row.id);
      this.members.set(
        members.map((m) => ({ userId: m.user_id, displayName: m.display_name, role: m.role })),
      );
      this.state.set('ready');
    })();
    return this.loading;
  }

  async create(name: string, displayName: string, baseCurrency: string): Promise<string> {
    const id = unwrap<string>(
      await this.supabase.rpc('create_household', {
        p_name: name,
        p_display_name: displayName,
        p_base_currency: baseCurrency,
      }),
    );
    await this.load();
    return id;
  }

  async join(code: string, displayName: string): Promise<void> {
    unwrap(await this.supabase.rpc('accept_invite', { p_code: code, p_display_name: displayName }));
    await this.load();
  }

  async createInvite(): Promise<string> {
    return unwrap<string>(await this.supabase.rpc('create_invite'));
  }

  async rename(name: string): Promise<void> {
    const household = this.household();
    if (!household) return;
    check(await this.supabase.from('households').update({ name }).eq('id', household.id));
    await this.load();
  }

  async setDisplayName(displayName: string): Promise<void> {
    const userId = this.session.user()?.id;
    if (!userId) return;
    check(
      await this.supabase
        .from('household_members')
        .update({ display_name: displayName })
        .eq('user_id', userId),
    );
    await this.load();
  }

  /** The member's name for an entry's author; empty for a removed account. */
  nameOf(userId: string | null): string {
    return this.members().find((member) => member.userId === userId)?.displayName ?? '';
  }
}
