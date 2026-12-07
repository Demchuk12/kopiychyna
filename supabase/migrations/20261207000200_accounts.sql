-- Accounts: where the money actually lies (cash, cards, deposits), next to envelopes, which say
-- what it is for. An income lands on an account, an expense is paid from one, and money moves
-- between accounts by transfer. Every account is shared; `owner_id` only labels whose it is.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('cash', 'debit', 'credit', 'deposit')),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  -- A member of the household, or null for a shared account.
  owner_id uuid references auth.users on delete set null,
  last4 text check (last4 ~ '^[0-9]{4}$'),
  -- Credit cards only: how far the balance may go below zero.
  credit_limit bigint check (credit_limit > 0),
  -- The balance when the account was added to the app, in its currency (negative for debt).
  opening_balance bigint not null default 0,
  sort integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, household_id),
  check (credit_limit is null or kind = 'credit')
);

create index on public.accounts (household_id);

alter table public.incomes add column account_id uuid;
alter table public.incomes add foreign key (account_id, household_id)
  references public.accounts (id, household_id);
create index on public.incomes (account_id);

alter table public.expenses add column account_id uuid;
alter table public.expenses add foreign key (account_id, household_id)
  references public.accounts (id, household_id);
create index on public.expenses (account_id);

create table public.account_transfers (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  from_account_id uuid not null,
  to_account_id uuid not null,
  amount_from bigint not null check (amount_from > 0),
  -- In the receiving account's currency; equals amount_from when the currencies match.
  amount_to bigint not null check (amount_to > 0),
  transferred_on date not null default current_date,
  note text check (char_length(note) <= 200),
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (from_account_id, household_id)
    references public.accounts (id, household_id) on delete cascade,
  foreign key (to_account_id, household_id)
    references public.accounts (id, household_id) on delete cascade,
  check (from_account_id <> to_account_id)
);

create index on public.account_transfers (household_id);
create index on public.account_transfers (from_account_id);
create index on public.account_transfers (to_account_id);

create view public.account_balances with (security_invoker = true) as
select
  a.id as account_id,
  a.household_id,
  (a.opening_balance
    + coalesce((select sum(i.amount) from public.incomes i where i.account_id = a.id), 0)
    - coalesce((select sum(x.amount) from public.expenses x where x.account_id = a.id), 0)
    + coalesce((select sum(t.amount_to) from public.account_transfers t
                where t.to_account_id = a.id), 0)
    - coalesce((select sum(t.amount_from) from public.account_transfers t
                where t.from_account_id = a.id), 0))::bigint
    as balance
from public.accounts a;

-- Invariants --------------------------------------------------------------------------------------

-- An account stays in its household, belongs to one of its members (or to both), and keeps its
-- currency once money has moved through it.
create function private.guard_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.household_id <> old.household_id then
    raise exception 'invalid_household';
  end if;
  if new.owner_id is not null and not exists (
    select 1 from public.household_members m
    where m.household_id = new.household_id and m.user_id = new.owner_id
  ) then
    raise exception 'invalid_owner';
  end if;
  if tg_op = 'UPDATE' and new.currency <> old.currency and (
    exists (select 1 from public.incomes i where i.account_id = old.id)
    or exists (select 1 from public.expenses x where x.account_id = old.id)
    or exists (select 1 from public.account_transfers t
               where t.from_account_id = old.id or t.to_account_id = old.id)
  ) then
    raise exception 'currency_locked';
  end if;
  return new;
end;
$$;

create trigger guard_account before insert or update on public.accounts
for each row execute function private.guard_account();

-- Money lands on, and leaves, an account in that account's currency.
create function private.guard_income_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.account_id is not null and new.currency <> (
    select a.currency from public.accounts a where a.id = new.account_id
  ) then
    raise exception 'currency_mismatch';
  end if;
  return new;
end;
$$;

create trigger guard_income_account before insert or update of account_id, currency
on public.incomes for each row execute function private.guard_income_account();

create function private.guard_expense_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.account_id is not null and (
    select a.currency from public.accounts a where a.id = new.account_id
  ) <> (
    select e.currency from public.envelopes e where e.id = new.envelope_id
  ) then
    raise exception 'currency_mismatch';
  end if;
  return new;
end;
$$;

create trigger guard_expense_account before insert or update of account_id, envelope_id
on public.expenses for each row execute function private.guard_expense_account();

create function private.guard_account_transfer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select a.currency from public.accounts a where a.id = new.from_account_id)
     = (select a.currency from public.accounts a where a.id = new.to_account_id)
     and new.amount_to <> new.amount_from then
    raise exception 'rate_mismatch';
  end if;
  return new;
end;
$$;

create trigger guard_account_transfer before insert or update on public.account_transfers
for each row execute function private.guard_account_transfer();

-- Row level security ------------------------------------------------------------------------------

alter table public.accounts enable row level security;
alter table public.account_transfers enable row level security;
revoke all on public.accounts, public.account_transfers from anon;

create policy "members read" on public.accounts for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.accounts for insert to authenticated
  with check (private.is_member(household_id));
create policy "members edit" on public.accounts for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.accounts for delete to authenticated
  using (private.is_member(household_id));

create policy "members read" on public.account_transfers for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.account_transfers for insert to authenticated
  with check (private.is_member(household_id) and created_by = (select auth.uid()));
create policy "members edit" on public.account_transfers for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.account_transfers for delete to authenticated
  using (private.is_member(household_id));

alter publication supabase_realtime add table public.accounts, public.account_transfers;
