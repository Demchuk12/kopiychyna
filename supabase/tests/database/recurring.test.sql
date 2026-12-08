-- Recurring payments: the schedule, settling an occurrence once, and who may see them.
begin;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ann@test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test'),
  ('00000000-0000-0000-0000-00000000000c', 'eve@test');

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
select pg_temp.act_as('c');
insert into fx select 'other', public.create_household('Elsewhere', 'Eve', 'UAH');

-- The schedule ------------------------------------------------------------------------------------

select is(private.next_due('2026-01-31', 'monthly', '2026-01-31'), '2026-02-28'::date,
  'a payment on the 31st falls on the last day of February');
select is(private.next_due('2026-01-31', 'monthly', '2026-02-28'), '2026-03-31'::date,
  'and returns to the 31st after it');
select is(private.next_due('2028-02-29', 'yearly', '2028-02-29'), '2029-02-28'::date,
  'a yearly payment on 29 February falls on the 28th in other years');
select is(private.next_due('2028-02-29', 'yearly', '2031-02-28'), '2032-02-29'::date,
  'and on the 29th in leap years');
select is(private.next_due('2026-12-07', 'weekly', '2026-12-28'), '2027-01-04'::date,
  'a weekly payment moves on by seven days');

-- Payments ----------------------------------------------------------------------------------------

select pg_temp.act_as('a');
insert into public.envelopes (id, household_id, name, kind, currency) values
  ('10000000-0000-0000-0000-000000000001', (select value::uuid from fx where key = 'household'),
   'Home', 'spending', 'UAH'),
  ('10000000-0000-0000-0000-000000000002', (select value::uuid from fx where key = 'household'),
   'Trips', 'spending', 'USD');

select lives_ok($$
  insert into public.recurring_payments (id, household_id, kind, name, amount, currency,
    envelope_id, frequency, starts_on)
  values ('20000000-0000-0000-0000-000000000001',
    (select value::uuid from fx where key = 'household'), 'expense', 'Internet', 30000, 'UAH',
    '10000000-0000-0000-0000-000000000001', 'monthly', '2026-12-10')
$$, 'a member adds a monthly expense');

select is((select next_due from public.recurring_payments
           where id = '20000000-0000-0000-0000-000000000001'), '2026-12-10'::date,
  'the first occurrence is the start date');

select throws_ok($$
  insert into public.recurring_payments (household_id, kind, name, amount, currency, envelope_id,
    frequency, starts_on)
  values ((select value::uuid from fx where key = 'household'), 'expense', 'Hotel', 100, 'UAH',
    '10000000-0000-0000-0000-000000000002', 'yearly', '2026-12-10')
$$, 'P0001', 'currency_mismatch', 'an expense is in its envelope''s currency');

select throws_ok($$
  insert into public.recurring_payments (household_id, kind, name, amount, currency, frequency,
    starts_on)
  values ((select value::uuid from fx where key = 'household'), 'expense', 'Nowhere', 100, 'UAH',
    'monthly', '2026-12-10')
$$, '23514', null, 'an expense names its envelope');

-- Settling ----------------------------------------------------------------------------------------

select pg_temp.act_as('b');
select lives_ok($$
  select public.record_recurring('20000000-0000-0000-0000-000000000001', '2026-12-10',
    '30000000-0000-0000-0000-000000000001', 31500, '2026-12-10', null)
$$, 'the partner records this month''s bill with its actual sum');

select results_eq($$
  select amount, note, created_by::text from public.expenses
  where id = '30000000-0000-0000-0000-000000000001'
$$, $$ values (31500::bigint, 'Internet'::text, '00000000-0000-0000-0000-00000000000b'::text) $$,
  'the expense carries the sum, the name and its author');

select is((select next_due from public.recurring_payments
           where id = '20000000-0000-0000-0000-000000000001'), '2027-01-10'::date,
  'the schedule moves on to next month');

select throws_ok($$
  select public.record_recurring('20000000-0000-0000-0000-000000000001', '2026-12-10',
    '30000000-0000-0000-0000-000000000002', 30000, '2026-12-10', null)
$$, 'P0001', 'already_settled', 'one occurrence is not recorded twice');

select lives_ok($$
  select public.skip_recurring('20000000-0000-0000-0000-000000000001', '2027-01-10')
$$, 'an occurrence can be skipped');

select pg_temp.act_as('a');
insert into public.recurring_payments (id, household_id, kind, name, amount, currency, frequency,
  starts_on)
values ('20000000-0000-0000-0000-000000000002',
  (select value::uuid from fx where key = 'household'), 'income', 'Salary', 4000000, 'UAH',
  'monthly', '2026-12-05');
select public.record_recurring('20000000-0000-0000-0000-000000000002', '2026-12-05',
  '30000000-0000-0000-0000-000000000003', 4000000, '2026-12-05', null);
select results_eq($$
  select source, amount from public.incomes where id = '30000000-0000-0000-0000-000000000003'
$$, $$ values ('Salary'::text, 4000000::bigint) $$, 'a recurring income is recorded as income');

update public.recurring_payments set frequency = 'weekly', starts_on = '2026-12-20'
where id = '20000000-0000-0000-0000-000000000001';
select is((select next_due from public.recurring_payments
           where id = '20000000-0000-0000-0000-000000000001'), '2026-12-20'::date,
  'a new schedule starts over from its start date');

-- Isolation --------------------------------------------------------------------------------------

select pg_temp.act_as('c');
select throws_ok($$
  select public.record_recurring('20000000-0000-0000-0000-000000000001', '2026-12-20',
    '30000000-0000-0000-0000-000000000004', 1, '2026-12-20', null)
$$, 'P0001', 'not_found', 'another household neither sees nor settles them');

select * from finish();
rollback;
