-- Who may see and change what, and the invariants the books keep whatever the client sends.
-- Functions raise a short code as the message; the app maps codes to text.

-- Membership --------------------------------------------------------------------------------------

create function private.is_member(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = target and m.user_id = (select auth.uid())
  );
$$;

create function private.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.household_id from public.household_members m where m.user_id = (select auth.uid());
$$;

grant usage on schema private to authenticated;
grant execute on function private.is_member(uuid) to authenticated;

-- Invariants --------------------------------------------------------------------------------------

-- An envelope stays in its household; its currency is fixed once money has moved through it.
create function private.guard_envelope() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.household_id <> old.household_id then
    raise exception 'invalid_household';
  end if;
  if new.currency <> old.currency and (
    exists (select 1 from public.allocations a
            where a.to_envelope_id = old.id or a.from_envelope_id = old.id)
    or exists (select 1 from public.expenses x where x.envelope_id = old.id)
  ) then
    raise exception 'currency_locked';
  end if;
  return new;
end;
$$;

create trigger guard_envelope before update on public.envelopes
for each row execute function private.guard_envelope();

-- An income never shrinks below what has already been distributed from it.
create function private.guard_income() returns trigger
language plpgsql set search_path = '' as $$
declare
  allocated bigint;
begin
  if new.household_id <> old.household_id then
    raise exception 'invalid_household';
  end if;
  select coalesce(sum(a.amount_from), 0) into allocated
  from public.allocations a where a.income_id = old.id;
  if allocated > 0 and new.currency <> old.currency then
    raise exception 'currency_locked';
  end if;
  if new.amount < allocated then
    raise exception 'over_allocated';
  end if;
  return new;
end;
$$;

create trigger guard_income before update on public.incomes
for each row execute function private.guard_income();

-- Security definer: the check must see every allocation of the income, and the income row is
-- locked so that two people distributing the same income at once cannot both pass.
create function private.guard_allocation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  source_currency char(3);
  target_currency char(3);
  income_amount bigint;
  allocated bigint;
begin
  if new.income_id is not null then
    select i.currency, i.amount into source_currency, income_amount
    from public.incomes i where i.id = new.income_id for update;

    select coalesce(sum(a.amount_from), 0) into allocated
    from public.allocations a
    where a.income_id = new.income_id and a.id <> new.id;

    if allocated + new.amount_from > income_amount then
      raise exception 'over_allocated';
    end if;
  else
    select e.currency into source_currency
    from public.envelopes e where e.id = new.from_envelope_id;
  end if;

  if new.currency_from <> source_currency then
    raise exception 'currency_mismatch';
  end if;

  select e.currency into target_currency
  from public.envelopes e where e.id = new.to_envelope_id;
  if target_currency = new.currency_from and new.amount_to <> new.amount_from then
    raise exception 'rate_mismatch';
  end if;

  return new;
end;
$$;

create trigger guard_allocation before insert or update on public.allocations
for each row execute function private.guard_allocation();

-- Row level security ------------------------------------------------------------------------------

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.envelopes enable row level security;
alter table public.distribution_templates enable row level security;
alter table public.template_items enable row level security;
alter table public.incomes enable row level security;
alter table public.allocations enable row level security;
alter table public.expenses enable row level security;

-- Nothing for anonymous visitors.
revoke all on all tables in schema public from anon;

-- Households, members and invites change only through the functions below.
revoke insert, update, delete on public.households, public.household_members,
  public.household_invites from authenticated;
grant update (name, base_currency) on public.households to authenticated;
grant update (display_name) on public.household_members to authenticated;

create policy "members read" on public.households for select to authenticated
  using (private.is_member(id));
create policy "members rename" on public.households for update to authenticated
  using (private.is_member(id)) with check (private.is_member(id));

create policy "members read" on public.household_members for select to authenticated
  using (private.is_member(household_id));
create policy "own name" on public.household_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "members read" on public.household_invites for select to authenticated
  using (private.is_member(household_id));

-- The household's books: any member reads and edits everything (decision: all money is shared).
create policy "members read" on public.envelopes for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.envelopes for insert to authenticated
  with check (private.is_member(household_id));
create policy "members edit" on public.envelopes for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.envelopes for delete to authenticated
  using (private.is_member(household_id));

create policy "members read" on public.distribution_templates for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.distribution_templates for insert to authenticated
  with check (private.is_member(household_id));
create policy "members edit" on public.distribution_templates for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.distribution_templates for delete to authenticated
  using (private.is_member(household_id));

create policy "members read" on public.template_items for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.template_items for insert to authenticated
  with check (private.is_member(household_id));
create policy "members edit" on public.template_items for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.template_items for delete to authenticated
  using (private.is_member(household_id));

-- Money rows also name their author, who must be the one writing them.
create policy "members read" on public.incomes for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.incomes for insert to authenticated
  with check (private.is_member(household_id) and created_by = (select auth.uid()));
create policy "members edit" on public.incomes for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.incomes for delete to authenticated
  using (private.is_member(household_id));

create policy "members read" on public.allocations for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.allocations for insert to authenticated
  with check (private.is_member(household_id) and created_by = (select auth.uid()));
create policy "members edit" on public.allocations for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.allocations for delete to authenticated
  using (private.is_member(household_id));

create policy "members read" on public.expenses for select to authenticated
  using (private.is_member(household_id));
create policy "members write" on public.expenses for insert to authenticated
  with check (private.is_member(household_id) and created_by = (select auth.uid()));
create policy "members edit" on public.expenses for update to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy "members delete" on public.expenses for delete to authenticated
  using (private.is_member(household_id));

-- Functions ---------------------------------------------------------------------------------------

create function public.create_household(p_name text, p_display_name text, p_base_currency text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  household uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authorized';
  end if;
  if private.my_household() is not null then
    raise exception 'already_member';
  end if;
  if char_length(coalesce(trim(p_name), '')) not between 1 and 60 then
    raise exception 'invalid_name';
  end if;
  if char_length(coalesce(trim(p_display_name), '')) not between 1 and 40 then
    raise exception 'invalid_display_name';
  end if;
  if coalesce(p_base_currency, '') !~ '^[A-Z]{3}$' then
    raise exception 'invalid_currency';
  end if;

  insert into public.households (name, base_currency)
  values (trim(p_name), p_base_currency)
  returning id into household;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (household, (select auth.uid()), trim(p_display_name), 'owner');

  return household;
end;
$$;

-- A code to send to the partner. Codes avoid look-alike characters: they may be typed by hand.
create function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare
  household uuid := private.my_household();
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  invite text;
begin
  if household is null then
    raise exception 'not_member';
  end if;
  loop
    invite := '';
    for i in 1..8 loop
      invite := invite || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.household_invites where code = invite);
  end loop;

  insert into public.household_invites (code, household_id, created_by)
  values (invite, household, (select auth.uid()));
  return invite;
end;
$$;

create function public.accept_invite(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  invite public.household_invites;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authorized';
  end if;
  if private.my_household() is not null then
    raise exception 'already_member';
  end if;
  if char_length(coalesce(trim(p_display_name), '')) not between 1 and 40 then
    raise exception 'invalid_display_name';
  end if;

  select * into invite from public.household_invites
  where code = upper(trim(p_code)) for update;
  if invite.code is null or invite.used_by is not null or invite.expires_at < now() then
    raise exception 'invite_invalid';
  end if;

  update public.household_invites
  set used_by = (select auth.uid()), used_at = now()
  where code = invite.code;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (invite.household_id, (select auth.uid()), trim(p_display_name), 'member');

  return invite.household_id;
end;
$$;

revoke execute on function public.create_household(text, text, text) from public, anon;
revoke execute on function public.create_invite() from public, anon;
revoke execute on function public.accept_invite(text, text) from public, anon;
grant execute on function public.create_household(text, text, text) to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.accept_invite(text, text) to authenticated;

-- Realtime: the other person's changes arrive while the app is open --------------------------------

alter publication supabase_realtime add table
  public.household_members,
  public.envelopes,
  public.distribution_templates,
  public.template_items,
  public.incomes,
  public.allocations,
  public.expenses;
