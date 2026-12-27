-- The plan of a trip. A stop without a crew is for everybody and is changed only by the organiser.
-- A stop with a crew belongs to that crew: nobody else can read it, not even that it is there.
create table if not exists public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  crew_id uuid references public.trip_crews(id) on delete cascade,
  day integer not null default 1 check (day between 1 and 31),
  position integer not null default 0,
  name text not null check (char_length(trim(name)) between 1 and 200),
  address text not null default '' check (char_length(address) <= 400),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  arrival_time time,
  visit_minutes integer check (visit_minutes between 0 and 1440),
  notes text not null default '' check (char_length(notes) <= 1500),
  fixed boolean not null default false,
  -- Crews that do not go to this stop, and the wishes it answers.
  without uuid[] not null default '{}',
  wishes uuid[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists trip_stops_trip_idx on public.trip_stops(trip_id, day, position);
create index if not exists trip_stops_crew_idx on public.trip_stops(crew_id);
create index if not exists trip_stops_user_idx on public.trip_stops(created_by);
alter table public.trip_stops enable row level security;
revoke all on public.trip_stops from public, anon, authenticated;
-- Goes up with every change of the common plan, so that an old copy never overwrites a newer one.
alter table public.trips add column if not exists plan_rev integer not null default 0;

create or replace function public.trip_stop_json(s public.trip_stops)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', s.id, 'own', s.crew_id is not null, 'day', s.day, 'name', s.name, 'address', s.address, 'lat', s.latitude, 'lon', s.longitude,
    'time', to_char(s.arrival_time, 'HH24:MI'), 'minutes', s.visit_minutes, 'notes', s.notes, 'fixed', s.fixed, 'without', to_jsonb(s.without), 'wishes', to_jsonb(s.wishes));
$$;

-- The common stops and those of the person's own crew, for all their trips.
create or replace function public.my_trip_plans()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('trip', t.id, 'rev', t.plan_rev, 'stops',
    coalesce((select jsonb_agg(public.trip_stop_json(s) order by s.day, s.position, s.created_at) from public.trip_stops s
      where s.trip_id = t.id and (s.crew_id is null or s.crew_id = m.crew_id)), '[]'::jsonb))), '[]'::jsonb)
  from (select x.trip_id, public.trip_crew_of(x.trip_id) as crew_id from (
      select p.trip_id from public.trip_people p where p.user_id = auth.uid()
      union
      select c.trip_id from public.trip_crews c join public.family_members f on f.family_id = c.family_id where f.user_id = auth.uid()
    ) x where auth.uid() is not null) m
  join public.trips t on t.id = m.trip_id where m.crew_id is not null;
$$;

-- One stop from the app, checked field by field. Crews and wishes of other trips are dropped.
create or replace function public.put_trip_stop(p_trip uuid, p_crew uuid, p_position integer, p_stop jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_without uuid[]; v_wishes uuid[];
begin
  if jsonb_typeof(p_stop) is distinct from 'object' or trim(coalesce(p_stop->>'name','')) = '' or (p_stop->>'lat') is null or (p_stop->>'lon') is null then raise exception 'A stop has no name or no place on the map'; end if;
  select coalesce(array_agg(c.id), '{}') into v_without from public.trip_crews c where p_crew is null and c.trip_id = p_trip and c.status = 'in' and c.id::text in (select jsonb_array_elements_text(coalesce(p_stop->'without', '[]'::jsonb)));
  select coalesce(array_agg(w.id), '{}') into v_wishes from public.trip_wishes w where w.trip_id = p_trip and w.id::text in (select jsonb_array_elements_text(coalesce(p_stop->'wishes', '[]'::jsonb)));
  insert into public.trip_stops(id, trip_id, crew_id, day, position, name, address, latitude, longitude, arrival_time, visit_minutes, notes, fixed, without, wishes, created_by)
  values (coalesce((p_stop->>'id')::uuid, gen_random_uuid()), p_trip, p_crew, coalesce((p_stop->>'day')::int, 1), p_position, left(trim(p_stop->>'name'), 200), left(coalesce(p_stop->>'address',''), 400),
    (p_stop->>'lat')::double precision, (p_stop->>'lon')::double precision, nullif(p_stop->>'time','')::time, nullif(p_stop->>'minutes','')::int, left(coalesce(p_stop->>'notes',''), 1500),
    coalesce((p_stop->>'fixed')::boolean, false) and nullif(p_stop->>'time','') is not null, v_without, v_wishes, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- The organiser saves the whole common plan. Stops of the crews are not touched.
create or replace function public.save_trip_plan(p_trip uuid, p_rev integer, p_stops jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v_rev integer; v_known uuid[]; r record;
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can change the plan for everybody'; end if;
  select plan_rev into v_rev from public.trips where id = p_trip for update;
  if v_rev is distinct from p_rev then raise exception 'The plan has just been changed on another phone. Look at it again first'; end if;
  if jsonb_typeof(p_stops) is distinct from 'array' or jsonb_array_length(p_stops) > 150 then raise exception 'The plan is too long'; end if;
  select coalesce(array_agg(id), '{}') into v_known from public.trip_stops where trip_id = p_trip and crew_id is null;
  delete from public.trip_stops where trip_id = p_trip and crew_id is null;
  -- A number is kept only when it was already in this plan.
  for r in select value as stop, ordinality::int as n from jsonb_array_elements(p_stops) with ordinality loop
    perform public.put_trip_stop(p_trip, null, r.n, case when (r.stop->>'id') = any(select x::text from unnest(v_known) x) then r.stop else r.stop - 'id' end);
  end loop;
  update public.trips set plan_rev = plan_rev + 1 where id = p_trip returning plan_rev into v_rev;
  return v_rev;
end;
$$;

create or replace function public.add_own_trip_stop(p_trip uuid, p_stop jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_crew uuid := public.trip_crew_of(p_trip);
begin
  if v_crew is null then raise exception 'You are not in this trip'; end if;
  if not public.trip_my_crew(v_crew) then raise exception 'A grown-up of your crew adds places'; end if;
  if (select count(*) from public.trip_stops where trip_id = p_trip and crew_id = v_crew) >= 100 then raise exception 'There are too many places. Take some out first'; end if;
  return public.put_trip_stop(p_trip, v_crew, 0, p_stop - 'id' - 'without' - 'wishes');
end;
$$;

create or replace function public.drop_own_trip_stop(p_stop uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.trip_stops s where s.id = p_stop and s.crew_id is not null and s.crew_id = public.trip_crew_of(s.trip_id) and public.trip_my_crew(s.crew_id);
  return found;
end;
$$;

revoke execute on function public.trip_stop_json(public.trip_stops), public.put_trip_stop(uuid,uuid,integer,jsonb) from public, anon, authenticated;
revoke execute on function public.my_trip_plans(), public.save_trip_plan(uuid,integer,jsonb), public.add_own_trip_stop(uuid,jsonb), public.drop_own_trip_stop(uuid) from public, anon;
grant execute on function public.my_trip_plans(), public.save_trip_plan(uuid,integer,jsonb), public.add_own_trip_stop(uuid,jsonb), public.drop_own_trip_stop(uuid) to authenticated;
