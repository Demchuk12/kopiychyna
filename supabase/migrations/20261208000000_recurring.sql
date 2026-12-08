-- Recurring payments: rent, utilities, subscriptions, a salary. The app reminds on the due day and
-- records the entry only when a person confirms it (the sum may differ this time), or skips it.
-- Both go through a function that checks the due date, so two people cannot settle one payment
-- twice.

create table public.recurring_payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  -- The expense's note or the income's source.
  name text not null check (char_length(name) between 1 and 60),
  -- The usual sum, in `currency`; the person may change it when recording.
  amount bigint not null check (amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  -- Expenses only: the envelope it is paid from.
  envelope_id uuid,
  account_id uuid,
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  -- The schedule's first date; its weekday or day of month repeats.
  starts_on date not null,
  -- The next occurrence not yet recorded or skipped.
  next_due date not null,
  archived_at timestamptz,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (envelope_id, household_id)
    references public.envelopes (id, household_id) on delete cascade,
  foreign key (account_id, household_id)
    references public.accounts (id, household_id) on delete set null (account_id),
  check ((kind = 'expense') = (envelope_id is not null))
);

create index on public.recurring_payments (household_id);
create index on public.recurring_payments (envelope_id);
create index on public.recurring_payments (account_id);

-- The occurrence after `due`. A monthly payment on the 31st falls on the last day of shorter
-- months and returns to the 31st after them; a yearly one on 29 February falls on the 28th.
create function private.next_due(anchor date, frequency text, due date) returns date
language sql immutable set search_path = '' as $$
  select case frequency
    when 'weekly' then due + 7
    when 'monthly' then least(
      (date_trunc('month', due) + interval '1 month')::date + (extract(day from anchor)::int - 1),
      (date_trunc('month', due) + interval '2 months' - interval '1 day')::date
    )
    when 'yearly' then (anchor + make_interval(
      years => extract(year from due)::int + 1 - extract(year from anchor)::int
    ))::date
  end;
$$;

grant execute on function private.next_due(date, text, date) to authenticated;

-- Invariants --------------------------------------------------------------------------------------

-- A payment stays in its household, matches the currency of its envelope and account, and starts
-- its schedule over when the schedule changes.
create function private.guard_recurring() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.household_id <> old.household_id then
    raise exception 'invalid_household';
  end if;
  if new.envelope_id is not null and new.currency <> (
    select e.currency from public.envelopes e where e.id = new.envelope_id
  ) then
    raise exception 'currency_mismatch';
  end if;
  if new.account_id is not null and new.currency <> (
    select a.currency from public.accounts a where a.id = new.account_id
  ) then
    raise exception 'currency_mismatch';
  end if;
  if tg_op = 'INSERT'
     or new.starts_on <> old.starts_on
     or new.frequency <> old.frequency then
    new.next_due := new.starts_on;
  end if;
  return new;
end;
$$;

create trigger guard_recurring before insert or update on public.recurring_payments
for each row execute function private.guard_recurring();

-- Settling ----------------------------------------------------------------------------------------

-- Records the occurrence due on `p_due` as an expense or income with the caller's id and sum,
-- then moves the schedule on. Runs as the caller, so row level security still applies.
create function public.record_recurring(
  p_id uuid,
  p_due date,
  p_entry_id uuid,
  p_amount bigint,
  p_on date,
  p_account_id uuid
) returns void
language plpgsql set search_path = '' as $$
declare
  r public.recurring_payments;
begin
  select * into r from public.recurring_payments where id = p_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if r.next_due <> p_due or r.archived_at is not null then
    raise exception 'already_settled';
  end if;

  if r.kind = 'expense' then
    insert into public.expenses (id, household_id, envelope_id, amount, spent_on, account_id, note)
    values (p_entry_id, r.household_id, r.envelope_id, p_amount, p_on, p_account_id, r.name);
  else
    insert into public.incomes (id, household_id, amount, currency, received_on, source, account_id)
    values (p_entry_id, r.household_id, p_amount, r.currency, p_on, r.name, p_account_id);
  end if;

  update public.recurring_payments
  set next_due = private.next_due(r.starts_on, r.frequency, r.next_due)
  where id = p_id;
end;
$$;

-- Moves the schedule past the occurrence due on `p_due` without recording anything.
create function public.skip_recurring(p_id uuid, p_due date) returns void
language plpgsql set search_path = '' as $$
declare
  r public.recurring_payments;
begin
  select * into r from public.recurring_payments where id = p_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if r.next_due <> p_due or r.archived_at is not null then
    raise exception 'already_settled';
  end if;
  update public.recurring_payments
  set next_due = private.next_due(r.starts_on, r.frequency, r.next_due)
  where id = p_id;
end;
$$;

revoke execute on function public.record_recurring(uuid, date, uuid, bigint, date, uuid)
  from public, anon;
revoke execute on function public.skip_recurring(uuid, date) from public, anon;
grant execute on function public.record_recurring(uuid, date, uuid, bigint, date, uuid)
  to authenticated;
grant execute on function public.skip_recurring(uuid, date) to authenticated;

-- Row level security ------------------------------------------------------------------------------

alter table public.recurring_payments enable row level security;
revoke all on public.recurring_payments from anon;

create policy "members read" on public.recurring_payments for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.recurring_payments for insert to authenticated
  with check (private.is_member(household_id) and created_by = (select auth.uid()));
create policy "members edit" on public.recurring_payments for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.recurring_payments for delete to authenticated
  using (private.is_member(household_id));

alter publication supabase_realtime add table public.recurring_payments;
