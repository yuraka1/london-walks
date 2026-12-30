-- Where a trip goes, who speaks for a crew, and who follows when that person leaves.
-- NOT APPLIED ANYWHERE. Design: docs/DESIGN_INVITES.md, sections 2 and 8. Way back: supabase/rollback/ and docs/RUNBOOK.md.
-- Safe to run again. Needs 20261231100000_links_expire.sql before it.

alter table public.trips
  add column if not exists city text check (char_length(city) between 1 and 120),
  add column if not exists time_zone text,
  add column if not exists preview_title boolean not null default false,
  add column if not exists preview_city boolean not null default false;

-- An ordinary crew has one captain. A family crew has none here: its owner and admins speak for it, as everywhere in the app.
-- captain has no foreign key on purpose, so the column alone proves nothing. The rule "the captain is somebody who is in the crew" is
-- kept by trip_captain_left, which changes it in the step in which that person goes, also when the account is deleted, and is
-- checked at the end of every transaction by trip_captain_is_there, whoever writes. A key would make the choice of the next captain wait for the account of that
-- person, and two people who go at once would wait for each other.
alter table public.trip_crews add column if not exists captain uuid;
alter table public.trip_crews drop constraint if exists trip_crews_family_has_no_captain;
alter table public.trip_crews add constraint trip_crews_family_has_no_captain check (family_id is null or captain is null);
-- A crew does not end any more because the person who made it deletes the account.
alter table public.trip_crews alter column created_by drop not null;
alter table public.trip_crews drop constraint if exists trip_crews_created_by_fkey;
alter table public.trip_crews add constraint trip_crews_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;

-- in_since: when the person came in. created_at is when they asked and is never used for this.
-- can_invite: the captain has allowed it. can_invite_by: which captain. Empty with can_invite on: waits for a new captain.
alter table public.trip_people
  add column if not exists in_since timestamptz,
  add column if not exists can_invite boolean not null default false,
  add column if not exists can_invite_by uuid references auth.users(id) on delete set null;
create index if not exists trip_crews_captain_idx on public.trip_crews(captain);
create index if not exists trip_people_can_invite_by_idx on public.trip_people(can_invite_by);

-- Who may open an invitation, become captain or be allowed to invite: everybody who is not a "member" in a family.
-- This is a rule of the app about roles. It is not a statement about anybody's age.
create or replace function public.trip_grown_up(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and not exists (select 1 from public.family_members m where m.user_id = p_user and m.role = 'member');
$$;

-- The longest in the crew, then the smallest number. Nobody who is still asking.
create or replace function public.trip_next_captain(p_crew uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.user_id from public.trip_people p
  where p.crew_id = p_crew and p.status = 'in' and public.trip_grown_up(p.user_id)
  order by p.in_since nulls last, p.user_id limit 1;
$$;

-- May this person invite for this crew? Family: owner and admins. Otherwise the captain, or somebody the present captain has allowed.
-- Decision N: the present captain is asked for nothing else. Whoever becomes a "member" of a family later stays captain and may invite;
-- do not add trip_grown_up to that line. It counts for becoming captain and for being allowed by one.
create or replace function public.trip_can_invite(p_crew uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_crews c where c.id = p_crew and c.status = 'in' and (
    (c.family_id is not null and public.can_manage_family(c.family_id))
    or (c.family_id is null and c.captain = auth.uid())
    or (c.family_id is null and public.trip_grown_up(auth.uid()) and exists (select 1 from public.trip_people p
      where p.crew_id = c.id and p.user_id = auth.uid() and p.status = 'in' and p.can_invite and p.can_invite_by = c.captain))));
$$;

-- One order for everything that changes who is in a trip: the own account, the trip, the crew, the invitation. So nobody waits for
-- somebody who waits for them. The own account comes first because rows that name it need it, and deleting it holds it already.
create or replace function public.trip_lock(p_trip uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from auth.users where id = auth.uid() for key share;
  if not found then raise exception 'Authentication required'; end if;
  perform 1 from public.trips where id = p_trip for no key update;
end;
$$;
-- The trips in which a deleted account changes who is there. To keep up: a new table or column that ties an account to a trip and
-- whose row decides who is in the trip, who made it or who made a crew belongs here too. tests/invites.mjs lists every table that
-- ties the two and fails when a new one appears, so that somebody decides.
create or replace function public.trips_of_account(p_user uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select t.id from public.trips t where t.created_by = p_user
  union select p.trip_id from public.trip_people p where p.user_id = p_user
  union select c.trip_id from public.trip_crews c where c.created_by = p_user;
$$;
-- An account is deleted: its trips come next, before the database goes through the crews by itself. This runs for every account that
-- is deleted, and an error here would keep the account. So it only locks. Never add anything that can fail.
create or replace function public.trip_account_goes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.trips t where t.id in (select public.trips_of_account(old.id)) order by t.id for no key update;
  return old;
end;
$$;
-- Decision P: the name of a crew may be the name of the person who made it, and nobody can tell. So it goes with the account,
-- in the same step in which the database forgets who it was. Decision Q: a family stays recognisable as one, without a name.
create or replace function public.trip_crew_forgets_name()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.name := case when new.family_id is null then 'Crew' else 'Family' end;
  return new;
end;
$$;

-- The rules stand at the tables and not in each function: they hold for leaving, for taking out and for a deleted account.
create or replace function public.trip_first_captain()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.family_id is null and new.captain is null then new.captain := new.created_by; end if;
  return new;
end;
$$;
create or replace function public.trip_person_in_since()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'in' and new.in_since is null and exists (select 1 from public.trip_crews c where c.id = new.crew_id and c.status = 'in') then
    new.in_since := now();
  end if;
  return new;
end;
$$;
create or replace function public.trip_crew_comes_in()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.trip_people set in_since = now() where crew_id = new.id and status = 'in' and in_since is null;
  return null;
end;
$$;
create or replace function public.trip_captain_left()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_crew public.trip_crews%rowtype; v_next uuid;
begin
  -- The locks come first, trip before crew: when two people leave at the same moment, the second sees whom the first has chosen.
  perform 1 from public.trips where id = old.trip_id for no key update;
  select * into v_crew from public.trip_crews where id = old.crew_id for no key update;
  if not found or v_crew.family_id is not null or (v_crew.captain is not null and v_crew.captain <> old.user_id) then return null; end if;
  v_next := public.trip_next_captain(v_crew.id);
  if v_next is null then
    delete from public.trip_crews where id = v_crew.id;
  else
    update public.trip_crews set captain = v_next where id = v_crew.id;
    -- What the captain before has allowed stays written down, but does nothing until the new one confirms it.
    update public.trip_people set can_invite_by = null, can_invite = can_invite and user_id <> v_next where crew_id = v_crew.id and can_invite;
  end if;
  return null;
end;
$$;

-- At the end of every transaction: an ordinary crew has a captain who is in it, and whoever is newly put there may be one. For all
-- who write, also by hand in the SQL editor and for functions that come later. What is wrong is refused as a whole.
create or replace function public.trip_captain_is_there()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_crew public.trip_crews%rowtype;
begin
  if tg_table_name = 'trip_people' then v_id := old.crew_id; else v_id := new.id; end if;
  select * into v_crew from public.trip_crews where id = v_id;
  if not found or v_crew.family_id is not null then return null; end if;
  if not exists (select 1 from public.trip_people p where p.crew_id = v_crew.id and p.user_id = v_crew.captain and p.status = 'in') then
    raise exception 'The captain of a crew has to be somebody who is in it';
  end if;
  -- Decision N: only when the captain changes. Whoever is captain already is not asked again.
  if tg_table_name = 'trip_crews' and tg_op = 'UPDATE' then
    if new.captain is distinct from old.captain and not public.trip_grown_up(v_crew.captain) then raise exception 'A member of a family cannot become captain'; end if;
  end if;
  return null;
end;
$$;

-- What is there already. Nobody wrote down when somebody came in, so all of them count from this moment and the number decides.
update public.trip_people p set in_since = now() from public.trip_crews c
  where c.id = p.crew_id and p.status = 'in' and c.status = 'in' and p.in_since is null;
update public.trip_crews c set captain = coalesce(
    (select p.user_id from public.trip_people p where p.crew_id = c.id and p.status = 'in' and p.user_id = c.created_by and public.trip_grown_up(p.user_id)),
    public.trip_next_captain(c.id))
  where c.family_id is null and c.captain is null;

drop trigger if exists trip_account_goes on auth.users;
create trigger trip_account_goes before delete on auth.users for each row execute function public.trip_account_goes();
drop trigger if exists trip_crew_forgets_name on public.trip_crews;
create trigger trip_crew_forgets_name before update of created_by on public.trip_crews for each row when (old.created_by is not null and new.created_by is null) execute function public.trip_crew_forgets_name();
drop trigger if exists trip_first_captain on public.trip_crews;
create trigger trip_first_captain before insert on public.trip_crews for each row execute function public.trip_first_captain();
drop trigger if exists trip_person_in_since on public.trip_people;
create trigger trip_person_in_since before insert or update of status on public.trip_people for each row execute function public.trip_person_in_since();
drop trigger if exists trip_crew_comes_in on public.trip_crews;
create trigger trip_crew_comes_in after update of status on public.trip_crews for each row when (old.status = 'asking' and new.status = 'in') execute function public.trip_crew_comes_in();
drop trigger if exists trip_captain_left on public.trip_people;
create trigger trip_captain_left after delete on public.trip_people for each row when (old.status = 'in') execute function public.trip_captain_left();
drop trigger if exists trip_captain_is_there on public.trip_crews;
create constraint trigger trip_captain_is_there after insert or update of captain, family_id on public.trip_crews deferrable initially deferred for each row execute function public.trip_captain_is_there();
drop trigger if exists trip_captain_is_there on public.trip_people;
create constraint trigger trip_captain_is_there after delete or update of status, crew_id, user_id on public.trip_people deferrable initially deferred for each row execute function public.trip_captain_is_there();

-- The captain allows somebody of the crew to invite, or takes it back.
create or replace function public.set_can_invite(p_crew uuid, p_user uuid, p_yes boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_crew public.trip_crews%rowtype; v_yes boolean := coalesce(p_yes, false);
begin
  perform public.trip_lock((select c.trip_id from public.trip_crews c where c.id = p_crew));
  select * into v_crew from public.trip_crews where id = p_crew and status = 'in' and family_id is null for no key update;
  if not found or not coalesce(v_crew.captain = auth.uid(), false) then raise exception 'Only the captain of the crew decides who invites'; end if;
  update public.trip_people set can_invite = v_yes, can_invite_by = case when v_yes then v_crew.captain end
    where crew_id = p_crew and user_id = p_user and user_id <> v_crew.captain and status = 'in' and (not v_yes or public.trip_grown_up(user_id));
  return found;
end;
$$;

-- A new captain confirms those whom the captain before had allowed. Says how many it was.
create or replace function public.confirm_invite_delegates(p_crew uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_crew public.trip_crews%rowtype; v_n integer;
begin
  perform public.trip_lock((select c.trip_id from public.trip_crews c where c.id = p_crew));
  select * into v_crew from public.trip_crews where id = p_crew and status = 'in' and family_id is null for no key update;
  if not found or not coalesce(v_crew.captain = auth.uid(), false) then raise exception 'Only the captain of the crew decides who invites'; end if;
  update public.trip_people set can_invite_by = v_crew.captain
    where crew_id = p_crew and status = 'in' and can_invite and can_invite_by is null and public.trip_grown_up(user_id);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- The zone belongs to where the trip goes, not to the phone. Only names like Europe/Prague that the database knows.
create or replace function public.set_trip_place(p_trip uuid, p_city text, p_zone text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_city text := nullif(regexp_replace(trim(coalesce(p_city, '')), '\s+', ' ', 'g'), '');
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can change the trip'; end if;
  if char_length(v_city) > 120 then raise exception 'The name of the city is too long'; end if;
  if p_zone is not null and not (p_zone ~ '^(UTC|[A-Z][A-Za-z]+/[A-Za-z0-9_+/-]+)$' and exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_zone)) then
    raise exception 'This time zone is not known';
  end if;
  update public.trips set city = v_city, time_zone = p_zone where id = p_trip;
  return found;
end;
$$;
create or replace function public.set_trip_preview(p_trip uuid, p_title boolean, p_city boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can change the trip'; end if;
  update public.trips set preview_title = coalesce(p_title, false), preview_city = coalesce(p_city, false) where id = p_trip;
  return found;
end;
$$;

revoke execute on function public.trip_grown_up(uuid), public.trip_next_captain(uuid), public.trip_can_invite(uuid), public.trip_first_captain(), public.trip_lock(uuid), public.trip_account_goes(), public.trips_of_account(uuid), public.trip_captain_is_there(), public.trip_crew_forgets_name(),
  public.trip_person_in_since(), public.trip_crew_comes_in(), public.trip_captain_left() from public, anon, authenticated;
revoke execute on function public.set_can_invite(uuid, uuid, boolean), public.confirm_invite_delegates(uuid), public.set_trip_place(uuid, text, text),
  public.set_trip_preview(uuid, boolean, boolean) from public, anon;
grant execute on function public.set_can_invite(uuid, uuid, boolean), public.confirm_invite_delegates(uuid), public.set_trip_place(uuid, text, text),
  public.set_trip_preview(uuid, boolean, boolean) to authenticated;
