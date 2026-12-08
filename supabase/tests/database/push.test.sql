-- Push notifications: each person manages only their own devices, and new entries call the
-- `notify` function once it is configured.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ann@test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test');

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims',
           json_build_object('sub', '00000000-0000-0000-0000-00000000000' || who,
                             'role', 'authenticated')::text, true);
$$;

create temp table fx (key text primary key, value text) on commit drop;
grant all on fx to authenticated;

select pg_temp.act_as('a');
insert into fx select 'household', public.create_household('Home', 'Ann', 'UAH');
insert into fx select 'invite', public.create_invite();
select pg_temp.act_as('b');
select public.accept_invite((select value from fx where key = 'invite'), 'Bob');

-- Devices -----------------------------------------------------------------------------------------

select pg_temp.act_as('a');
select lives_ok($$
  insert into public.push_subscriptions (household_id, endpoint, p256dh, auth)
  values ((select value::uuid from fx where key = 'household'),
    'https://push.example/ann', 'key', 'secret')
$$, 'a member turns notifications on for a device');

select is((select topics from public.push_subscriptions where endpoint = 'https://push.example/ann'),
  '{recurring,overspent,partner_income}'::text[], 'with every topic by default');

select throws_ok($$
  update public.push_subscriptions set topics = '{spam}' where endpoint = 'https://push.example/ann'
$$, '23514', null, 'only known topics');

select throws_ok($$
  insert into public.push_subscriptions (household_id, endpoint, p256dh, auth)
  values ((select value::uuid from fx where key = 'household'),
    'http://push.example/plain', 'key', 'secret')
$$, '23514', null, 'push services are reached over https');

select pg_temp.act_as('b');
select is((select count(*)::int from public.push_subscriptions), 0,
  'the partner does not see someone else''s devices');
delete from public.push_subscriptions;
reset role;
select is((select count(*)::int from public.push_subscriptions), 1, 'nor remove them');

-- Calling the function ----------------------------------------------------------------------------

select pg_temp.act_as('a');
insert into public.envelopes (id, household_id, name, kind, currency) values
  ('10000000-0000-0000-0000-000000000001', (select value::uuid from fx where key = 'household'),
   'Food', 'spending', 'UAH');

select lives_ok($$
  insert into public.expenses (id, household_id, envelope_id, amount, spent_on)
  values ('30000000-0000-0000-0000-000000000001',
    (select value::uuid from fx where key = 'household'),
    '10000000-0000-0000-0000-000000000001', 100, '2026-12-08')
$$, 'without the function''s address an entry is saved and nothing is sent');

reset role;
select vault.create_secret('https://functions.example/notify', 'notify_url');
select vault.create_secret('shared-secret', 'notify_secret');
delete from net.http_request_queue;

select pg_temp.act_as('b');
insert into public.incomes (id, household_id, amount, currency, received_on, source)
values ('30000000-0000-0000-0000-000000000002',
  (select value::uuid from fx where key = 'household'), 4000000, 'UAH', '2026-12-08', 'Salary');

reset role;
select results_eq($$
  select url, convert_from(body, 'utf8')::jsonb, headers->>'x-notify-secret'
  from net.http_request_queue
$$, $$ values ('https://functions.example/notify',
  '{"type": "income", "id": "30000000-0000-0000-0000-000000000002"}'::jsonb, 'shared-secret') $$,
  'a new income calls the function with its id and the shared secret');

select is((select schedule from cron.job where jobname = 'notify-daily'), '0 6,7 * * *',
  'reminders are asked for every morning');

select * from finish();
rollback;
