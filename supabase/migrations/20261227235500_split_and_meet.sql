-- Being somewhere else for a while, and one spot where everybody meets.

-- "I have to be somewhere": the other crews see who is away and until when, never the place unless it is shown to them.
create table if not exists public.trip_away (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  crew_id uuid not null references public.trip_crews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  whole boolean not null default true,
  day integer not null default 1 check (day between 1 and 31),
  from_time time not null,
  to_time time not null,
  -- When they said themselves that they will be later than planned.
  back_at time,
  place text check (char_length(place) <= 200),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  only_me boolean not null default false,
  shown boolean not null default false,
  created_at timestamptz not null default now(),
  check (to_time > from_time),
  check (not (only_me and (whole or shown)))
);
create index if not exists trip_away_trip_idx on public.trip_away(trip_id, day);
create index if not exists trip_away_crew_idx on public.trip_away(crew_id);
create index if not exists trip_away_user_idx on public.trip_away(user_id);
alter table public.trip_away enable row level security;
revoke all on public.trip_away from public, anon, authenticated;

create or replace function public.my_trip_away()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'trip', a.trip_id, 'crew', a.crew_id, 'whole', a.whole, 'mine', a.user_id = auth.uid(), 'day', a.day,
      'from', to_char(a.from_time, 'HH24:MI'), 'to', to_char(a.to_time, 'HH24:MI'), 'back', to_char(a.back_at, 'HH24:MI'),
      'edit', a.crew_id = m.crew_id and (a.user_id = auth.uid() or (a.whole and public.trip_my_crew(a.crew_id))))
    || case when a.crew_id = m.crew_id then jsonb_build_object('by', (select f.display_name from public.profiles f where f.user_id = a.user_id), 'only_me', a.only_me, 'shown', a.shown) else '{}'::jsonb end
    || case when a.shown or a.user_id = auth.uid() or (a.crew_id = m.crew_id and not a.only_me) then jsonb_build_object('place', a.place, 'lat', a.latitude, 'lon', a.longitude) else '{}'::jsonb end
    order by a.day, a.from_time, a.id), '[]'::jsonb)
  from (select x.trip_id, public.trip_crew_of(x.trip_id) as crew_id from (
      select p.trip_id from public.trip_people p where p.user_id = auth.uid()
      union
      select c.trip_id from public.trip_crews c join public.family_members f on f.family_id = c.family_id where f.user_id = auth.uid()
    ) x where auth.uid() is not null) m
  join public.trip_away a on a.trip_id = m.trip_id where m.crew_id is not null;
$$;

create or replace function public.add_trip_away(p_trip uuid, p_away jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_crew uuid := public.trip_crew_of(p_trip); v_id uuid; v_whole boolean := coalesce((p_away->>'whole')::boolean, true); v_only boolean;
begin
  if v_crew is null then raise exception 'You are not in this trip'; end if;
  if not public.trip_my_crew(v_crew) then raise exception 'Ask a grown-up of your crew'; end if;
  if nullif(p_away->>'from','') is null or nullif(p_away->>'to','') is null then raise exception 'Say from when until when'; end if;
  if (p_away->>'to')::time <= (p_away->>'from')::time then raise exception 'The end is before the start'; end if;
  if (select count(*) from public.trip_away where trip_id = p_trip and crew_id = v_crew) >= 60 then raise exception 'There are too many. Take some out first'; end if;
  v_only := not v_whole and coalesce((p_away->>'only_me')::boolean, false);
  insert into public.trip_away(trip_id, crew_id, user_id, whole, day, from_time, to_time, place, latitude, longitude, only_me, shown)
  values (p_trip, v_crew, auth.uid(), v_whole, coalesce((p_away->>'day')::int, 1), (p_away->>'from')::time, (p_away->>'to')::time, nullif(left(trim(coalesce(p_away->>'place','')), 200), ''),
    (p_away->>'lat')::double precision, (p_away->>'lon')::double precision, v_only, not v_only and coalesce((p_away->>'shown')::boolean, false)) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.trip_away_mine(p_away uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trip_away a where a.id = p_away and a.crew_id = public.trip_crew_of(a.trip_id) and (a.user_id = auth.uid() or (a.whole and public.trip_my_crew(a.crew_id))));
$$;
create or replace function public.drop_trip_away(p_away uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.trip_away_mine(p_away) then return false; end if;
  delete from public.trip_away where id = p_away; return found;
end;
$$;
-- "We will be there at 14:20": tells the time and nothing else.
create or replace function public.say_trip_back(p_away uuid, p_at time)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.trip_away_mine(p_away) then return false; end if;
  update public.trip_away set back_at = p_at where id = p_away; return found;
end;
$$;

-- A crew decides for itself whether it goes to a common stop.
create or replace function public.go_to_trip_stop(p_stop uuid, p_go boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_trip uuid; v_crew uuid;
begin
  select trip_id into v_trip from public.trip_stops where id = p_stop and crew_id is null;
  if not found then raise exception 'This stop is not in the plan any more'; end if;
  v_crew := public.trip_crew_of(v_trip);
  if v_crew is null or not public.trip_my_crew(v_crew) then raise exception 'A grown-up of your crew decides'; end if;
  perform 1 from public.trips where id = v_trip for update;
  update public.trip_stops set without = case when p_go then array_remove(without, v_crew) else array_append(array_remove(without, v_crew), v_crew) end where id = p_stop;
  update public.trips set plan_rev = plan_rev + 1 where id = v_trip;
  return true;
end;
$$;

-- "Meet here": one spot for a family or for all crews of a trip. Only the spot is stored, nobody is followed. It ends by itself after three hours.
create table if not exists public.meets (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references public.families(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  accuracy integer check (accuracy between 0 and 100000),
  hint text not null default '' check (char_length(hint) <= 80),
  created_at timestamptz not null default now(),
  check ((family_id is null) <> (trip_id is null)),
  check ((latitude is null) = (longitude is null)),
  check (latitude is not null or hint <> '')
);
create table if not exists public.meet_answers (
  meet_id uuid not null references public.meets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  state text not null check (state in ('here','lost')),
  created_at timestamptz not null default now(),
  primary key (meet_id, user_id)
);
create unique index if not exists meets_one_family on public.meets(family_id) where family_id is not null;
create unique index if not exists meets_one_trip on public.meets(trip_id) where trip_id is not null;
create index if not exists meets_user_idx on public.meets(user_id);
create index if not exists meet_answers_user_idx on public.meet_answers(user_id);
alter table public.meets enable row level security;
alter table public.meet_answers enable row level security;
revoke all on public.meets, public.meet_answers from public, anon, authenticated;

create or replace function public.meet_is_mine(p_family uuid, p_trip uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and case when p_family is not null then public.is_family_member(p_family) else public.trip_crew_of(p_trip) is not null end;
$$;
-- How a person is called: by name inside the family or crew, by the name of the crew for everybody else.
create or replace function public.meet_name(p_user uuid, p_family uuid, p_trip uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when p_family is not null or p_user = auth.uid() then (select display_name from public.profiles where user_id = p_user) else (
    select case when c.id = public.trip_crew_of(p_trip) then (select display_name from public.profiles where user_id = p_user) else c.name end
    from public.trip_crews c where c.trip_id = p_trip and c.status = 'in' and (exists (select 1 from public.trip_people p where p.crew_id = c.id and p.user_id = p_user and p.status = 'in')
      or exists (select 1 from public.family_members f where f.family_id = c.family_id and f.user_id = p_user)) limit 1) end;
$$;
create or replace function public.my_meets()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'trip', m.trip_id, 'by', public.meet_name(m.user_id, m.family_id, m.trip_id), 'mine', m.user_id = auth.uid(),
      'can_end', m.user_id = auth.uid() or (m.family_id is not null and public.can_manage_family(m.family_id)) or (m.trip_id is not null and public.trip_can_run(m.trip_id)),
      'lat', m.latitude, 'lon', m.longitude, 'accuracy', m.accuracy, 'hint', m.hint, 'ago', floor(extract(epoch from now() - m.created_at))::int,
      'answer', (select a.state from public.meet_answers a where a.meet_id = m.id and a.user_id = auth.uid()),
      'answers', coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(public.meet_name(a.user_id, m.family_id, m.trip_id), 'Someone'), 'state', a.state) order by a.created_at) from public.meet_answers a where a.meet_id = m.id and a.user_id <> auth.uid()), '[]'::jsonb),
      'silent', case when m.family_id is not null then coalesce((select jsonb_agg(coalesce(p.display_name, 'Someone') order by f.joined_at) from public.family_members f left join public.profiles p on p.user_id = f.user_id
          where f.family_id = m.family_id and f.user_id not in (m.user_id, auth.uid()) and not exists (select 1 from public.meet_answers a where a.meet_id = m.id and a.user_id = f.user_id)), '[]'::jsonb) end
    ) order by m.created_at desc), '[]'::jsonb)
  from public.meets m where m.created_at > now() - interval '3 hours' and public.meet_is_mine(m.family_id, m.trip_id);
$$;

create or replace function public.call_meet(p_trip uuid, p_lat double precision, p_lon double precision, p_accuracy integer, p_hint text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_family uuid; v_id uuid; v_hint text := left(regexp_replace(trim(coalesce(p_hint, '')), '\s+', ' ', 'g'), 80);
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_trip is null then
    select family_id into v_family from public.family_members where user_id = auth.uid() order by joined_at desc limit 1;
    if v_family is null then raise exception 'You have no family here yet'; end if;
  elsif public.trip_crew_of(p_trip) is null then raise exception 'You are not in this trip'; end if;
  if (p_lat is null or p_lon is null) and v_hint = '' then raise exception 'Say in a few words where you are'; end if;
  -- One spot at a time: the newest call counts.
  delete from public.meets where (p_trip is null and family_id = v_family) or (p_trip is not null and trip_id = p_trip);
  insert into public.meets(family_id, trip_id, user_id, latitude, longitude, accuracy, hint)
  values (v_family, p_trip, auth.uid(), case when p_lon is not null then p_lat end, case when p_lat is not null then p_lon end, least(greatest(p_accuracy, 0), 100000), v_hint) returning id into v_id;
  return v_id;
end;
$$;
create or replace function public.answer_meet(p_meet uuid, p_state text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.meets m where m.id = p_meet and m.user_id <> auth.uid() and public.meet_is_mine(m.family_id, m.trip_id)) then return false; end if;
  insert into public.meet_answers(meet_id, user_id, state) values (p_meet, auth.uid(), p_state) on conflict (meet_id, user_id) do update set state = excluded.state, created_at = now();
  return true;
end;
$$;
create or replace function public.end_meet(p_meet uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.meets m where m.id = p_meet and (m.user_id = auth.uid() or (m.family_id is not null and public.can_manage_family(m.family_id)) or (m.trip_id is not null and public.trip_can_run(m.trip_id)));
  return found;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['trip_away_mine(uuid)','meet_is_mine(uuid,uuid)','meet_name(uuid,uuid,uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['my_trip_away()','add_trip_away(uuid,jsonb)','drop_trip_away(uuid)','say_trip_back(uuid,time)','go_to_trip_stop(uuid,boolean)','my_meets()','call_meet(uuid,double precision,double precision,integer,text)','answer_meet(uuid,text)','end_meet(uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
