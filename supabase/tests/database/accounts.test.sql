-- Accounts: where the money lies, its balance, its currency, and who may see it.
begin;
select plan(15);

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

-- Accounts ---------------------------------------------------------------------------------------

select pg_temp.act_as('a');
select lives_ok($$
  insert into public.accounts (id, household_id, name, kind, currency, owner_id, last4,
    opening_balance)
  values
    ('30000000-0000-0000-0000-000000000001', (select value::uuid from fx where key = 'household'),
     'Card', 'debit', 'UAH', '00000000-0000-0000-0000-00000000000b', '4242', 50000),
    ('30000000-0000-0000-0000-000000000002', (select value::uuid from fx where key = 'household'),
     'Cash', 'cash', 'UAH', null, null, 0),
    ('30000000-0000-0000-0000-000000000003', (select value::uuid from fx where key = 'household'),
     'Dollars', 'deposit', 'USD', null, null, 0)
$$, 'members add accounts, owned by one of them or shared');

select throws_ok($$
  insert into public.accounts (household_id, name, kind, currency, owner_id)
  values ((select value::uuid from fx where key = 'household'), 'Not ours', 'cash', 'UAH',
    '00000000-0000-0000-0000-00000000000c')
$$, 'P0001', 'invalid_owner', 'an account belongs to a member of its household');

select throws_ok($$
  insert into public.accounts (household_id, name, kind, currency, credit_limit)
  values ((select value::uuid from fx where key = 'household'), 'Cash', 'cash', 'UAH', 100)
$$, '23514', null, 'only a credit card has a limit');

select lives_ok($$
  insert into public.accounts (id, household_id, name, kind, currency, credit_limit)
  values ('30000000-0000-0000-0000-000000000004',
    (select value::uuid from fx where key = 'household'), 'Credit', 'credit', 'UAH', 2000000)
$$, 'a credit card keeps its limit');

-- Money through accounts -------------------------------------------------------------------------

insert into public.envelopes (id, household_id, name, kind, currency) values
  ('10000000-0000-0000-0000-000000000001', (select value::uuid from fx where key = 'household'),
   'Food', 'spending', 'UAH');

select lives_ok($$
  insert into public.incomes (household_id, amount, currency, source, account_id)
  values ((select value::uuid from fx where key = 'household'), 100000, 'UAH', 'Salary',
    '30000000-0000-0000-0000-000000000001')
$$, 'an income lands on an account');

select throws_ok($$
  insert into public.incomes (household_id, amount, currency, source, account_id)
  values ((select value::uuid from fx where key = 'household'), 100, 'USD', 'Gift',
    '30000000-0000-0000-0000-000000000001')
$$, 'P0001', 'currency_mismatch', 'an income lands in the account''s currency');

select lives_ok($$
  insert into public.expenses (household_id, envelope_id, amount, account_id)
  values ((select value::uuid from fx where key = 'household'),
    '10000000-0000-0000-0000-000000000001', 30000, '30000000-0000-0000-0000-000000000001')
$$, 'an expense is paid from an account');

select throws_ok($$
  insert into public.expenses (household_id, envelope_id, amount, account_id)
  values ((select value::uuid from fx where key = 'household'),
    '10000000-0000-0000-0000-000000000001', 100, '30000000-0000-0000-0000-000000000003')
$$, 'P0001', 'currency_mismatch', 'dollars do not pay a hryvnia envelope');

select lives_ok($$
  insert into public.account_transfers (household_id, from_account_id, to_account_id,
    amount_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 20000, 20000)
$$, 'cash is withdrawn from a card');

select throws_ok($$
  insert into public.account_transfers (household_id, from_account_id, to_account_id,
    amount_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 100, 90)
$$, 'P0001', 'rate_mismatch', 'the same currency moves one to one');

select results_eq($$
  select account_id::text, balance from public.account_balances order by account_id
$$, $$ values
  ('30000000-0000-0000-0000-000000000001', 100000::bigint),
  ('30000000-0000-0000-0000-000000000002', 20000::bigint),
  ('30000000-0000-0000-0000-000000000003', 0::bigint),
  ('30000000-0000-0000-0000-000000000004', 0::bigint)
$$, 'balance = opening + incomes - expenses + transfers in - transfers out');

select throws_ok($$
  update public.accounts set currency = 'EUR' where id = '30000000-0000-0000-0000-000000000001'
$$, 'P0001', 'currency_locked', 'an account keeps its currency once money moved');

select lives_ok($$
  update public.accounts set currency = 'EUR' where id = '30000000-0000-0000-0000-000000000003'
$$, 'an unused account may change its currency');

-- Isolation --------------------------------------------------------------------------------------

select pg_temp.act_as('c');
select is((select count(*)::int from public.accounts) + (select count(*)::int
  from public.account_transfers), 0, 'another household sees no accounts or transfers');

select throws_ok($$
  insert into public.account_transfers (household_id, from_account_id, to_account_id,
    amount_from, amount_to)
  values ((select value::uuid from fx where key = 'household'),
    '30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 1, 1)
$$, '42501', null, 'nobody else moves the money');

select * from finish();
rollback;
