-- A household's books: membership, isolation between households, and the invariants of money.
begin;
select plan(28);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ann@test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test'),
  ('00000000-0000-0000-0000-00000000000c', 'eve@test'),
  ('00000000-0000-0000-0000-00000000000d', 'dan@test');

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims',
           json_build_object('sub', '00000000-0000-0000-0000-00000000000' || who,
                             'role', 'authenticated')::text, true);
$$;

create temp table fx (key text primary key, value text) on commit drop;
grant all on fx to authenticated;

-- Ann creates the household and invites Bob ----------------------------------------------------

select pg_temp.act_as('a');
insert into fx select 'household', public.create_household('Home', 'Ann', 'UAH');
insert into fx select 'invite', public.create_invite();

select throws_ok($$select public.create_household('Again', 'Ann', 'UAH')$$,
  'P0001', 'already_member', 'one household per person');

select pg_temp.act_as('b');
select is(public.accept_invite(lower((select value from fx where key = 'invite')), 'Bob')::text,
  (select value from fx where key = 'household'), 'the partner joins by code, in any case');

select pg_temp.act_as('d');
select throws_ok(format($$select public.accept_invite(%L, 'Dan')$$,
  (select value from fx where key = 'invite')),
  'P0001', 'invite_invalid', 'an invite works once');

select pg_temp.act_as('b');
select is((select count(*)::int from public.household_members), 2, 'members see each other');
select throws_ok($$update public.household_members set role = 'owner'$$,
  '42501', null, 'a member cannot change roles');

-- Envelopes and money ----------------------------------------------------------------------------

select pg_temp.act_as('a');
insert into public.envelopes (id, household_id, name, kind, currency) values
  ('10000000-0000-0000-0000-000000000001', (select value::uuid from fx where key = 'household'),
   'Food', 'spending', 'UAH'),
  ('10000000-0000-0000-0000-000000000002', (select value::uuid from fx where key = 'household'),
   'Dollars', 'saving', 'USD');
insert into public.incomes (id, household_id, amount, currency, source) values
  ('20000000-0000-0000-0000-000000000001', (select value::uuid from fx where key = 'household'),
   1000000, 'UAH', 'Salary');

select lives_ok($$
  insert into public.allocations (household_id, income_id, to_envelope_id, amount_from,
    currency_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
    600000, 'UAH', 600000)
$$, 'an income goes into an envelope');

select throws_ok($$
  insert into public.allocations (household_id, income_id, to_envelope_id, amount_from,
    currency_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
    500000, 'UAH', 500000)
$$, 'P0001', 'over_allocated', 'no more can be distributed than came in');

select lives_ok($$
  insert into public.allocations (household_id, income_id, to_envelope_id, amount_from,
    currency_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
    400000, 'UAH', 9500)
$$, 'hryvnias buy dollars at the rate actually paid');

select throws_ok($$
  insert into public.allocations (household_id, from_envelope_id, to_envelope_id, amount_from,
    currency_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
    100, 'USD', 100)
$$, 'P0001', 'currency_mismatch', 'a transfer is in the source envelope''s currency');

select throws_ok($$
  insert into public.envelopes (id, household_id, name, kind, currency)
  values ('10000000-0000-0000-0000-000000000003',
    (select value::uuid from fx where key = 'household'), 'Fun', 'spending', 'UAH');
  insert into public.allocations (household_id, from_envelope_id, to_envelope_id, amount_from,
    currency_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003',
    100, 'UAH', 200)
$$, 'P0001', 'rate_mismatch', 'one currency has no rate');

select pg_temp.act_as('b');
insert into public.expenses (household_id, envelope_id, amount) values
  ((select value::uuid from fx where key = 'household'),
   '10000000-0000-0000-0000-000000000001', 150000);

select is((select balance from public.envelope_balances
           where envelope_id = '10000000-0000-0000-0000-000000000001'),
  450000::numeric, 'an envelope holds what came in minus what was spent');
select is((select remaining from public.income_balances
           where income_id = '20000000-0000-0000-0000-000000000001'),
  0::numeric, 'a fully distributed income has nothing left');

select throws_ok($$update public.incomes set amount = 500000$$,
  'P0001', 'over_allocated', 'an income cannot shrink below what was distributed');
select throws_ok(
  $$update public.envelopes set currency = 'EUR'
    where id = '10000000-0000-0000-0000-000000000001'$$,
  'P0001', 'currency_locked', 'an envelope keeps its currency once money moved through it');
select throws_ok(format($$
  insert into public.incomes (household_id, amount, currency, source, created_by)
  values (%L, 100, 'UAH', 'Gift', '00000000-0000-0000-0000-00000000000a')$$,
  (select value from fx where key = 'household')),
  '42501', null, 'nobody writes in another member''s name');

select lives_ok($$
  insert into public.allocations (household_id, from_envelope_id, to_envelope_id, amount_from,
    currency_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
    41000, 'UAH', 1000)
$$, 'money moves between envelopes, across currencies too');
select is((select balance from public.envelope_balances
           where envelope_id = '10000000-0000-0000-0000-000000000002'),
  10500::numeric, 'a transfer reaches the other envelope');

-- Either partner corrects an entry ----------------------------------------------------------------

select pg_temp.act_as('a');
select isnt_empty($$update public.expenses set amount = 100000, note = 'Market' returning id$$,
  'a member corrects the partner''s expense');
select is((select balance from public.envelope_balances
           where envelope_id = '10000000-0000-0000-0000-000000000001'),
  459000::numeric, 'the envelope follows the corrected sum');

-- Another household sees nothing ----------------------------------------------------------------

select pg_temp.act_as('c');
select lives_ok($$select public.create_household('Elsewhere', 'Eve', 'EUR')$$,
  'a stranger has a household of their own');
select is((select count(*)::int from public.envelopes), 0, 'foreign envelopes are invisible');
select is((select count(*)::int from public.incomes), 0, 'foreign incomes are invisible');
select is((select count(*)::int from public.envelope_balances), 0, 'foreign balances are invisible');
select throws_ok(format($$
  insert into public.expenses (household_id, envelope_id, amount)
  values (%L, '10000000-0000-0000-0000-000000000001', 100)$$,
  (select value from fx where key = 'household')),
  '42501', null, 'nobody writes into a foreign household');
select is_empty($$update public.envelopes set name = 'Mine' returning id$$,
  'foreign envelopes cannot be changed');
select is_empty($$update public.expenses set amount = 1 returning id$$,
  'foreign expenses cannot be changed');
select is_empty($$update public.incomes set source = 'Mine' returning id$$,
  'foreign incomes cannot be changed');

reset role;
set local role anon;
select throws_ok('select * from public.envelopes', '42501', null, 'anonymous visitors see nothing');

select * from finish();
rollback;
