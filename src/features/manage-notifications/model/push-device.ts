import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { Membership } from '@entities/session';
import { VAPID_PUBLIC_KEY } from '@shared/api';
import { I18n } from '@shared/i18n';
import { PushApi } from '../api/push-api';
import { PUSH_TOPICS, type PushState, type PushTopic } from './push.types';

/** This device's push subscription, kept in step with its row in the database. */
@Injectable({ providedIn: 'root' })
export class PushDevice {
  private readonly push = inject(SwPush);
  private readonly api = inject(PushApi);
  private readonly membership = inject(Membership);
  private readonly i18n = inject(I18n);

  readonly state = signal<PushState>('loading');
  readonly topics = signal<readonly PushTopic[]>(PUSH_TOPICS);
  private endpoint: string | null = null;

  constructor() {
    void this.load();
    // Notifications speak the app's language on this device.
    effect(() => {
      const locale = this.i18n.locale();
      untracked(() => {
        if (this.state() === 'on' && this.endpoint) {
          void this.api.update(this.endpoint, { locale }).catch(() => undefined);
        }
      });
    });
  }

  private supported(): boolean {
    return this.push.isEnabled && typeof window !== 'undefined' && 'PushManager' in window;
  }

  private async current(): Promise<PushSubscription | null> {
    const registration = await navigator.serviceWorker.getRegistration();
    return (await registration?.pushManager.getSubscription()) ?? null;
  }

  private async load(): Promise<void> {
    if (!this.supported()) return this.state.set('unsupported');
    if (Notification.permission === 'denied') return this.state.set('denied');
    const subscription = await this.current();
    const topics = subscription ? await this.api.topics(subscription.endpoint) : null;
    if (subscription && topics) {
      this.endpoint = subscription.endpoint;
      this.topics.set(topics);
      this.state.set('on');
    } else {
      this.state.set('off');
    }
  }

  /** Asks the browser for permission, subscribes and stores the device. */
  async enable(): Promise<void> {
    const household = this.membership.household();
    if (!household) return;
    let subscription: PushSubscription;
    try {
      subscription = await this.push.requestSubscription({ serverPublicKey: VAPID_PUBLIC_KEY });
    } catch (error) {
      if (Notification.permission === 'denied') return this.state.set('denied');
      throw error;
    }
    const keys = subscription.toJSON().keys ?? {};
    await this.api.save({
      id: crypto.randomUUID(),
      householdId: household.id,
      endpoint: subscription.endpoint,
      p256dh: keys['p256dh'] ?? '',
      auth: keys['auth'] ?? '',
      topics: [...this.topics()],
      locale: this.i18n.locale(),
    });
    this.endpoint = subscription.endpoint;
    this.state.set('on');
  }

  /** Stops pushes to this device and forgets it. */
  async disable(): Promise<void> {
    if (this.endpoint) await this.api.remove(this.endpoint);
    await this.push.unsubscribe().catch(() => undefined);
    this.endpoint = null;
    this.state.set('off');
  }

  async setTopic(topic: PushTopic, on: boolean): Promise<void> {
    const topics = PUSH_TOPICS.filter((t) => (t === topic ? on : this.topics().includes(t)));
    const before = this.topics();
    this.topics.set(topics);
    if (!this.endpoint) return;
    try {
      await this.api.update(this.endpoint, { topics });
    } catch (error) {
      this.topics.set(before);
      throw error;
    }
  }

  test(): Promise<number> {
    return this.api.test();
  }

  /** Before signing out: this device should not keep getting that person's notifications. */
  async forget(): Promise<void> {
    if (this.state() === 'on') await this.disable().catch(() => undefined);
  }
}
