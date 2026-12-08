// Push notifications. The database calls this function, with a shared secret, after a new expense
// or income and every morning; a signed-in person may also ask for a test push to their own
// devices. It reads what it needs with the service role and sends Web Push messages that the
// app's service worker shows. Subscriptions the push service no longer knows are deleted.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { generateRequestDetails } from 'web-push';
import { type Due, type Locale, TEXTS, money } from './texts.ts';

type Topic = 'recurring' | 'overspent' | 'partner_income';

interface Subscription {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  topics: Topic[];
  locale: Locale;
}

interface Message {
  title: string;
  body: string;
  /** Where a tap opens the app. */
  url: string;
  /** A newer notification with the same tag replaces the older one. */
  tag: string;
}

/** The hour, in Kyiv, at which reminders go out. */
const REMINDER_HOUR = 9;
const ZONE = 'Europe/Kyiv';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

/** Today's date and hour in Kyiv. */
function kyivNow(): { date: string; hour: number } {
  const now = new Date();
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(now);
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: 'numeric', hourCycle: 'h23' }).format(
      now,
    ),
  );
  return { date, hour };
}

class Sender {
  sent = 0;

  constructor(private readonly db: SupabaseClient) {}

  /** The household's devices that want `topic`, leaving out one person's when asked. */
  async devices(householdId: string, topic: Topic | null, except?: string | null) {
    let query = this.db.from('push_subscriptions').select('*').eq('household_id', householdId);
    if (topic) query = query.contains('topics', [topic]);
    if (except) query = query.neq('user_id', except);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as Subscription[];
  }

  async send(devices: Subscription[], message: (locale: Locale) => Message): Promise<void> {
    await Promise.all(devices.map((device) => this.push(device, message(device.locale))));
  }

  private async push(device: Subscription, message: Message): Promise<void> {
    // The shape Angular's service worker shows by itself, and where a tap takes the app.
    const payload = JSON.stringify({
      notification: {
        title: message.title,
        body: message.body,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: message.tag,
        lang: device.locale,
        data: {
          onActionClick: {
            default: { operation: 'navigateLastFocusedOrOpen', url: message.url },
          },
        },
      },
    });
    const request = generateRequestDetails(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      payload,
      {
        TTL: 24 * 60 * 60,
        urgency: 'normal',
        vapidDetails: {
          subject: Deno.env.get('VAPID_SUBJECT') ?? 'https://kopiychyna.vercel.app',
          publicKey: env('VAPID_PUBLIC_KEY'),
          privateKey: env('VAPID_PRIVATE_KEY'),
        },
      },
    );
    // fetch sets the length itself.
    const { 'Content-Length': _, ...headers } = request.headers as Record<string, string>;
    const response = await fetch(request.endpoint, {
      method: request.method,
      headers,
      body: request.body,
    });
    await response.body?.cancel();
    if (response.status === 404 || response.status === 410) {
      // The browser dropped the subscription: forget the device.
      await this.db.from('push_subscriptions').delete().eq('id', device.id);
    } else if (!response.ok) {
      console.error('push failed', response.status, new URL(device.endpoint).host);
    } else {
      this.sent += 1;
    }
  }
}

/** A new expense that took its envelope below zero. */
async function expense(db: SupabaseClient, sender: Sender, id: string): Promise<void> {
  const { data: x } = await db
    .from('expenses')
    .select('amount, household_id, created_by, envelope:envelopes(id, name, currency)')
    .eq('id', id)
    .maybeSingle();
  if (!x) return;
  const envelope = x.envelope as unknown as { id: string; name: string; currency: string };
  const { data: row } = await db
    .from('envelope_balances')
    .select('balance')
    .eq('envelope_id', envelope.id)
    .single();
  const balance = Number(row?.balance ?? 0);
  // Only the expense that crossed zero: the ones after it would repeat the news.
  if (balance >= 0 || balance + Number(x.amount) < 0) return;

  const devices = await sender.devices(x.household_id, 'overspent', x.created_by);
  await sender.send(devices, (locale) => ({
    title: TEXTS[locale].overspentTitle(envelope.name),
    body: TEXTS[locale].overspentBody(money(balance, envelope.currency, locale)),
    url: `/envelopes/${envelope.id}`,
    tag: `overspent-${envelope.id}`,
  }));
}

/** A new income, for the partner who did not record it. */
async function income(db: SupabaseClient, sender: Sender, id: string): Promise<void> {
  const { data: income } = await db
    .from('incomes')
    .select('amount, currency, source, household_id, created_by')
    .eq('id', id)
    .maybeSingle();
  if (!income) return;
  const { data: member } = await db
    .from('household_members')
    .select('display_name')
    .eq('household_id', income.household_id)
    .eq('user_id', income.created_by)
    .maybeSingle();

  const devices = await sender.devices(income.household_id, 'partner_income', income.created_by);
  await sender.send(devices, (locale) => ({
    title: TEXTS[locale].incomeTitle(money(Number(income.amount), income.currency, locale)),
    body: TEXTS[locale].incomeBody(member?.display_name ?? '', income.source),
    url: `/incomes/${id}`,
    tag: `income-${id}`,
  }));
}

/** Every household's payments due today or earlier, once a day. */
async function daily(db: SupabaseClient, sender: Sender, force: boolean): Promise<void> {
  const now = kyivNow();
  if (!force && now.hour !== REMINDER_HOUR) return;
  const { data, error } = await db
    .from('recurring_payments')
    .select('household_id, name, amount, currency, next_due')
    .is('archived_at', null)
    .lte('next_due', now.date)
    .order('next_due');
  if (error) throw error;

  const byHousehold = new Map<string, Due[]>();
  for (const p of data ?? []) {
    const list = byHousehold.get(p.household_id) ?? [];
    list.push({
      name: p.name,
      amount: Number(p.amount),
      currency: p.currency,
      overdue: p.next_due < now.date,
    });
    byHousehold.set(p.household_id, list);
  }
  for (const [householdId, items] of byHousehold) {
    const devices = await sender.devices(householdId, 'recurring');
    await sender.send(devices, (locale) => ({
      title: TEXTS[locale].dueTitle(items),
      body: TEXTS[locale].dueBody(items, locale),
      url: '/',
      tag: 'recurring',
    }));
  }
}

/** A push to the caller's own devices, to see that it works. */
async function test(db: SupabaseClient, sender: Sender, request: Request): Promise<Response> {
  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return json({ code: 'not_authenticated' }, 401);
  const { data, error } = await db
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', auth.user.id);
  if (error) throw error;
  await sender.send((data ?? []) as Subscription[], (locale) => ({
    title: TEXTS[locale].testTitle,
    body: TEXTS[locale].testBody,
    url: '/settings',
    tag: 'test',
  }));
  return json({ sent: sender.sent });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'POST') return json({ code: 'method_not_allowed' }, 405);

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });
  const sender = new Sender(db);
  try {
    const body = await request.json().catch(() => ({}));
    if (body.type === 'test') return await test(db, sender, request);

    if (request.headers.get('x-notify-secret') !== env('NOTIFY_SECRET')) {
      return json({ code: 'forbidden' }, 403);
    }
    if (body.type === 'expense') await expense(db, sender, String(body.id));
    else if (body.type === 'income') await income(db, sender, String(body.id));
    else if (body.type === 'daily') await daily(db, sender, body.force === true);
    else return json({ code: 'unknown_type' }, 400);
    return json({ sent: sender.sent });
  } catch (error) {
    console.error(error);
    return json({ code: 'notify_failed' }, 500);
  }
});
