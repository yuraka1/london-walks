-- Trips with friends. A trip has crews; a crew is one person, several people or a whole family.
-- Every crew has its own invitation link, so it is always known who invited whom.
-- The tables are closed: people reach them only through the functions below. Families, routes and ideas are not changed.

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 80),
  starts_on date,
  ends_on date,
  status text not null default 'open' check (status in ('waiting','open')),
  needs_ok boolean not null default true,
  created_by uuid not null references auth.users(id) on delete cascade,
  family_id uuid references public.families(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create table if not exists public.trip_crews (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  family_id uuid references public.families(id) on delete cascade,
  organiser boolean not null default false,
  status text not null default 'asking' check (status in ('asking','in')),
  invited_by uuid references public.trip_crews(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (trip_id, family_id)
);
create table if not exists public.trip_people (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  crew_id uuid not null references public.trip_crews(id) on delete cascade,
  status text not null default 'in' check (status in ('asking','in')),
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create table if not exists public.trip_links (
  crew_id uuid primary key references public.trip_crews(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex')
);
create index if not exists trips_created_by_idx on public.trips(created_by);
create index if not exists trips_family_idx on public.trips(family_id);
create index if not exists trip_crews_family_idx on public.trip_crews(family_id);
create index if not exists trip_crews_invited_by_idx on public.trip_crews(invited_by);
create index if not exists trip_crews_created_by_idx on public.trip_crews(created_by);
create index if not exists trip_people_user_idx on public.trip_people(user_id);
create index if not exists trip_people_crew_idx on public.trip_people(crew_id);

alter table public.trips enable row level security;
alter table public.trip_crews enable row level security;
alter table public.trip_people enable row level security;
alter table public.trip_links enable row level security;
revoke all on public.trips, public.trip_crews, public.trip_people, public.trip_links from public, anon, authenticated;

-- The organiser: the person who made the trip, or the owner and admins of the family it was made for.
create or replace function public.trip_can_run(p_trip uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips t where t.id = p_trip and (
    (t.family_id is null and t.created_by = auth.uid()) or (t.family_id is not null and public.can_manage_family(t.family_id))));
$$;
-- A grown-up of the crew: for a family its owner and admins, otherwise anyone in the crew.
create or replace function public.trip_my_crew(p_crew uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trip_crews c where c.id = p_crew and (
    (c.family_id is not null and public.can_manage_family(c.family_id))
    or (c.family_id is null and exists (select 1 from public.trip_people p where p.crew_id = c.id and p.user_id = auth.uid() and p.status = 'in'))));
$$;
-- 'in', 'asking' or null for the person who is signed in.
create or replace function public.trip_my_state(p_trip uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when bool_or(x.s = 'in') then 'in' when count(*) > 0 then 'asking' end from (
    select c.status as s from public.trip_crews c where c.trip_id = p_trip and c.family_id is not null and public.is_family_member(c.family_id)
    union all
    select case when c.status = 'in' and p.status = 'in' then 'in' else 'asking' end
    from public.trip_people p join public.trip_crews c on c.id = p.crew_id where p.trip_id = p_trip and p.user_id = auth.uid()
  ) x;
$$;

create or replace function public.create_trip(p_title text, p_from date, p_to date, p_with_family boolean, p_crew text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_family uuid; v_role text; v_trip uuid; v_crew uuid; v_with boolean := coalesce(p_with_family, false);
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if (select count(*) from public.trips where created_by = auth.uid()) >= 50 then raise exception 'You have too many trips. Delete old ones first'; end if;
  select family_id, role into v_family, v_role from public.family_members where user_id = auth.uid() order by joined_at desc limit 1;
  -- A member, often a child, starts a trip for the family; a grown-up opens it to friends.
  if v_role = 'member' then v_with := true; end if;
  if v_with and v_family is null then raise exception 'You have no family here yet'; end if;
  insert into public.trips(title, starts_on, ends_on, status, created_by, family_id)
  values (trim(p_title), p_from, p_to, case when v_role = 'member' then 'waiting' else 'open' end, auth.uid(), case when v_with then v_family end)
  returning id into v_trip;
  insert into public.trip_crews(trip_id, name, family_id, organiser, status, created_by)
  values (v_trip, trim(p_crew), case when v_with then v_family end, true, 'in', auth.uid()) returning id into v_crew;
  if not v_with then insert into public.trip_people(trip_id, user_id, crew_id) values (v_trip, auth.uid(), v_crew); end if;
  insert into public.trip_links(crew_id) values (v_crew);
  return v_trip;
end;
$$;

create or replace function public.approve_trip(p_trip uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.trip_can_run(p_trip) then raise exception 'A grown-up of the family has to say yes'; end if;
  update public.trips set status = 'open' where id = p_trip;
  return found;
end;
$$;

create or replace function public.update_trip(p_trip uuid, p_title text, p_from date, p_to date, p_needs_ok boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can change the trip'; end if;
  update public.trips set title = trim(p_title), starts_on = p_from, ends_on = p_to, needs_ok = coalesce(p_needs_ok, true) where id = p_trip;
  return found;
end;
$$;

create or replace function public.delete_trip(p_trip uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.trip_can_run(p_trip) and not exists (select 1 from public.trips where id = p_trip and created_by = auth.uid() and status = 'waiting') then
    raise exception 'Only the organiser can delete the trip';
  end if;
  delete from public.trips where id = p_trip;
  return found;
end;
$$;

-- What an invitation shows. Without signing in: only the trip, its dates and who invites.
create or replace function public.open_trip_invite(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', t.title, 'from', t.starts_on, 'to', t.ends_on, 'invited_by', c.name, 'needs_ok', t.needs_ok)
    || case when auth.uid() is null then '{}'::jsonb else jsonb_build_object(
      'trip_id', t.id, 'mine', public.trip_my_state(t.id),
      'role', (select m.role from public.family_members m where m.user_id = auth.uid() order by m.joined_at desc limit 1),
      'crews', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.created_at)
        from public.trip_crews x where x.trip_id = t.id and x.status = 'in' and x.family_id is null), '[]'::jsonb)) end
  from public.trip_links l join public.trip_crews c on c.id = l.crew_id and c.status = 'in'
  join public.trips t on t.id = c.trip_id and t.status = 'open'
  where char_length(p_token) = 32 and l.token = p_token;
$$;

create or replace function public.join_trip(p_token text, p_kind text, p_name text, p_crew uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_trip public.trips%rowtype; v_from uuid; v_family uuid; v_role text; v_state text; v_crew uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select c.id, c.trip_id into v_from, v_trip.id from public.trip_links l join public.trip_crews c on c.id = l.crew_id and c.status = 'in'
  where char_length(p_token) = 32 and l.token = p_token;
  if not found then raise exception 'This invitation is turned off'; end if;
  select * into v_trip from public.trips where id = v_trip.id and status = 'open' for update;
  if not found then raise exception 'This invitation is turned off'; end if;
  v_state := public.trip_my_state(v_trip.id);
  if v_state is not null then return v_state; end if;
  select family_id, role into v_family, v_role from public.family_members where user_id = auth.uid() order by joined_at desc limit 1;
  if v_role = 'member' then raise exception 'Ask a grown-up in your family to open this link'; end if;

  if p_kind = 'join' then
    if not exists (select 1 from public.trip_crews where id = p_crew and trip_id = v_trip.id and status = 'in' and family_id is null) then
      raise exception 'This crew is not in the trip any more';
    end if;
    insert into public.trip_people(trip_id, user_id, crew_id, status) values (v_trip.id, auth.uid(), p_crew, 'asking');
    return 'asking';
  end if;
  if p_kind not in ('me','family') then raise exception 'Choose who comes with you'; end if;
  if p_kind = 'family' and v_family is null then raise exception 'You have no family here yet'; end if;
  if (select count(*) from public.trip_crews where trip_id = v_trip.id) >= 20 then raise exception 'This trip is full'; end if;
  v_state := case when v_trip.needs_ok then 'asking' else 'in' end;
  insert into public.trip_crews(trip_id, name, family_id, status, invited_by, created_by)
  values (v_trip.id, trim(p_name), case when p_kind = 'family' then v_family end, v_state, v_from, auth.uid()) returning id into v_crew;
  if p_kind = 'me' then insert into public.trip_people(trip_id, user_id, crew_id) values (v_trip.id, auth.uid(), v_crew); end if;
  if v_state = 'in' then insert into public.trip_links(crew_id) values (v_crew); end if;
  return v_state;
end;
$$;

create or replace function public.answer_trip_crew(p_crew uuid, p_yes boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_trip uuid;
begin
  select trip_id into v_trip from public.trip_crews where id = p_crew and status = 'asking' for update;
  if not found then return false; end if;
  if not public.trip_can_run(v_trip) then raise exception 'Only the organiser can answer'; end if;
  if p_yes then
    update public.trip_crews set status = 'in' where id = p_crew;
    insert into public.trip_links(crew_id) values (p_crew) on conflict do nothing;
  else delete from public.trip_crews where id = p_crew; end if;
  return true;
end;
$$;

create or replace function public.answer_trip_person(p_crew uuid, p_user uuid, p_yes boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not (public.trip_my_crew(p_crew) or public.trip_can_run((select trip_id from public.trip_crews where id = p_crew))) then raise exception 'Only this crew can answer'; end if;
  if p_yes then update public.trip_people set status = 'in' where crew_id = p_crew and user_id = p_user and status = 'asking';
  else delete from public.trip_people where crew_id = p_crew and user_id = p_user and status = 'asking'; end if;
  return found;
end;
$$;

-- Leaving, or taking back a request that has not been answered.
create or replace function public.leave_trip(p_trip uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_crew public.trip_crews%rowtype;
begin
  select c.* into v_crew from public.trip_people p join public.trip_crews c on c.id = p.crew_id where p.trip_id = p_trip and p.user_id = auth.uid();
  if found then
    if v_crew.organiser then raise exception 'The organiser cannot leave. Delete the trip instead'; end if;
    delete from public.trip_people where trip_id = p_trip and user_id = auth.uid();
    delete from public.trip_crews c where c.id = v_crew.id and not exists (select 1 from public.trip_people p where p.crew_id = c.id and p.status = 'in');
    return true;
  end if;
  select c.* into v_crew from public.trip_crews c where c.trip_id = p_trip and c.family_id is not null and public.can_manage_family(c.family_id) limit 1;
  if not found then raise exception 'Only a grown-up of the family can leave the trip'; end if;
  if v_crew.organiser then raise exception 'The organiser cannot leave. Delete the trip instead'; end if;
  delete from public.trip_crews where id = v_crew.id;
  return true;
end;
$$;

create or replace function public.remove_trip_crew(p_crew uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.trip_can_run((select trip_id from public.trip_crews where id = p_crew)) then raise exception 'Only the organiser can remove a crew'; end if;
  delete from public.trip_crews where id = p_crew and not organiser;
  return found;
end;
$$;

create or replace function public.new_trip_link(p_crew uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_token text;
begin
  if not public.trip_my_crew(p_crew) then raise exception 'Only this crew can change its link'; end if;
  update public.trip_links set token = encode(extensions.gen_random_bytes(16), 'hex') where crew_id = p_crew returning token into v_token;
  return v_token;
end;
$$;

-- Everything one person may see about their trips. Links go only to grown-ups of the same crew,
-- requests only to those who can answer them. A person who is still asking sees just the title and dates.
create or replace function public.my_trips()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', t.id, 'title', t.title, 'from', t.starts_on, 'to', t.ends_on, 'mine', s.mine)
    || case when s.mine = 'asking' then '{}'::jsonb else jsonb_build_object(
      'status', t.status, 'needs_ok', t.needs_ok, 'run', s.run, 'can_delete', s.run or (t.status = 'waiting' and t.created_by = auth.uid()),
      'crews', (select jsonb_agg(jsonb_build_object(
          'id', c.id, 'name', c.name, 'status', c.status, 'organiser', c.organiser, 'family', c.family_id is not null,
          'mine', public.trip_my_crew(c.id) or (c.family_id is not null and public.is_family_member(c.family_id)),
          'speak', public.trip_my_crew(c.id),
          'invited_by', (select i.name from public.trip_crews i where i.id = c.invited_by),
          'who', case when c.status = 'asking' then (select p.display_name from public.profiles p where p.user_id = c.created_by) end,
          'token', case when t.status = 'open' and public.trip_my_crew(c.id) then (select l.token from public.trip_links l where l.crew_id = c.id) end,
          'asking', case when s.run or public.trip_my_crew(c.id) then coalesce((select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'name', coalesce(f.display_name, 'Someone')))
            from public.trip_people q left join public.profiles f on f.user_id = q.user_id where q.crew_id = c.id and q.status = 'asking'), '[]'::jsonb) end
        ) order by c.organiser desc, c.created_at)
        from public.trip_crews c where c.trip_id = t.id and (c.status = 'in' or s.run))) end
    order by t.starts_on nulls last, t.created_at desc), '[]'::jsonb)
  from public.trips t cross join lateral (select public.trip_my_state(t.id) as mine, public.trip_can_run(t.id) as run) s
  where auth.uid() is not null and s.mine is not null
    and (t.id in (select trip_id from public.trip_people where user_id = auth.uid())
      or t.id in (select c.trip_id from public.trip_crews c join public.family_members m on m.family_id = c.family_id where m.user_id = auth.uid()));
$$;

do $$
declare f text;
begin
  foreach f in array array['trip_can_run(uuid)','trip_my_crew(uuid)','trip_my_state(uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['create_trip(text,date,date,boolean,text)','approve_trip(uuid)','update_trip(uuid,text,date,date,boolean)','delete_trip(uuid)',
    'join_trip(text,text,text,uuid)','answer_trip_crew(uuid,boolean)','answer_trip_person(uuid,uuid,boolean)','leave_trip(uuid)','remove_trip_crew(uuid)','new_trip_link(uuid)','my_trips()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
revoke execute on function public.open_trip_invite(text) from public;
grant execute on function public.open_trip_invite(text) to anon, authenticated;
