import { Injectable, inject } from '@angular/core';
import { ApiError, SUPABASE, check } from '@shared/api';
import type { PushTopic } from '../model/push.types';

export interface DeviceRow {
  id: string;
  householdId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  topics: PushTopic[];
  locale: string;
}

/** This person's devices that receive push notifications, and the `notify` function. */
@Injectable({ providedIn: 'root' })
export class PushApi {
  private readonly supabase = inject(SUPABASE);

  async topics(endpoint: string): Promise<PushTopic[] | null> {
    const { data, error } = await this.supabase
      .from('push_subscriptions')
      .select('topics')
      .eq('endpoint', endpoint)
      .maybeSingle();
    if (error) throw error;
    return (data?.topics as PushTopic[] | undefined) ?? null;
  }

  async save(row: DeviceRow): Promise<void> {
    check(
      await this.supabase.from('push_subscriptions').upsert(
        {
          id: row.id,
          household_id: row.householdId,
          endpoint: row.endpoint,
          p256dh: row.p256dh,
          auth: row.auth,
          topics: row.topics,
          locale: row.locale,
        },
        { onConflict: 'endpoint' },
      ),
    );
  }

  async update(
    endpoint: string,
    changes: { topics?: PushTopic[]; locale?: string },
  ): Promise<void> {
    check(await this.supabase.from('push_subscriptions').update(changes).eq('endpoint', endpoint));
  }

  async remove(endpoint: string): Promise<void> {
    check(await this.supabase.from('push_subscriptions').delete().eq('endpoint', endpoint));
  }

  /** Sends a test notification to all of the caller's devices; resolves to how many got it. */
  async test(): Promise<number> {
    const { data, error } = await this.supabase.functions.invoke<{ sent: number }>('notify', {
      body: { type: 'test' },
    });
    if (error || !data) throw new ApiError('notify_failed');
    return data.sent;
  }
}
