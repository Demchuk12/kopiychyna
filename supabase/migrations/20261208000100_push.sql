-- Push notifications. Each device that turns them on stores its Web Push subscription here, with
-- the topics it wants. The database tells the `notify` Edge Function when something worth a
-- notification happens (a new expense or income) and, once a day, asks it to send reminders.
-- The function reads the data with the service role and sends the pushes.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  household_id uuid not null references public.households on delete cascade,
  -- The push service's address for this browser; unique per device and browser.
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  -- What this device wants to hear about.
  topics text[] not null default '{recurring,overspent,partner_income}'
    check (topics <@ '{recurring,overspent,partner_income}'::text[]),
  -- The language of the notifications' text.
  locale text not null default 'uk' check (locale in ('uk', 'en')),
  created_at timestamptz not null default now()
);

create index on public.push_subscriptions (household_id);
create index on public.push_subscriptions (user_id);

-- Row level security: a person sees and manages only their own devices ---------------------------

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon;

create policy "own devices read" on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own devices write" on public.push_subscriptions for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member(household_id));
create policy "own devices edit" on public.push_subscriptions for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_member(household_id));
create policy "own devices delete" on public.push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Calling the function ----------------------------------------------------------------------------

-- Posts `payload` to the `notify` function. Its address and shared secret live in Vault
-- (`notify_url`, `notify_secret`); without them (local development, tests) nothing is sent.
-- pg_net sends after the transaction commits, so a rolled-back entry never notifies.
create function private.notify(payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  url text;
  secret text;
begin
  select decrypted_secret into url from vault.decrypted_secrets where name = 'notify_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'notify_secret';
  if url is null or secret is null then
    return;
  end if;
  perform net.http_post(
    url := url,
    body := payload,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', secret),
    timeout_milliseconds := 10000
  );
end;
$$;

revoke execute on function private.notify(jsonb) from public, anon, authenticated;

-- A new expense may overspend its envelope; a new income is news for the partner.
create function private.notify_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(jsonb_build_object(
    'type', case tg_table_name when 'expenses' then 'expense' else 'income' end,
    'id', new.id
  ));
  return null;
end;
$$;

create trigger notify_expense after insert on public.expenses
for each row execute function private.notify_entry();
create trigger notify_income after insert on public.incomes
for each row execute function private.notify_entry();

-- Reminders of due payments at 9:00 in Kyiv. Cron runs in UTC, and Kyiv is UTC+2 in winter and
-- UTC+3 in summer: both hours call the function, which sends only when it is 9 in Kyiv.
select cron.schedule('notify-daily', '0 6,7 * * *', $$select private.notify('{"type":"daily"}')$$);
