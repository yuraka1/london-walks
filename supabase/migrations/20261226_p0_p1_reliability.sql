-- London Walks P0/P1 reliability migration.
-- Incremental and data-preserving. Safe to run against the current live schema.
-- Adds missing schema objects, tightens write policies and introduces atomic RPCs.
begin;

alter table public.route_stops
  add column if not exists visited boolean not null default false,
  add column if not exists actual_arrival_at timestamptz,
  add column if not exists actual_departure_at timestamptz;

create table if not exists public.route_days (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  day_number integer not null check (day_number > 0),
  travel_date date,
  title text,
  start_time time,
  end_time time,
  time_budget_minutes integer,
  notes text,
  created_at timestamptz not null default now(),
  unique (route_id,day_number)
);
create table if not exists public.route_day_stops (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.route_days(id) on delete cascade,
  stop_id uuid not null references public.route_stops(id) on delete cascade,
  position integer not null check (position >= 0),
  planned_arrival time,
  planned_departure time,
  status text not null default 'planned',
  created_at timestamptz not null default now()
);

create table if not exists public.route_track_sessions (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  day_id uuid references public.route_days(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null default 'gps',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.route_track_points (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.route_track_sessions(id) on delete cascade,
  recorded_at timestamptz not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_m double precision,
  created_at timestamptz not null default now()
);
create table if not exists public.route_visit_events (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  stop_id uuid references public.route_stops(id) on delete set null,
  stop_name text,
  stop_address text,
  session_id uuid references public.route_track_sessions(id) on delete set null,
  arrived_at timestamptz,
  departed_at timestamptz,
  source text not null default 'gps',
  confidence text not null default 'medium',
  created_at timestamptz not null default now()
);

-- Upgrade the existing visit-event table without losing existing event rows.
alter table public.route_visit_events
  add column if not exists stop_name text,
  add column if not exists stop_address text;
update public.route_visit_events e
set stop_name = coalesce(e.stop_name,s.name),
    stop_address = coalesce(e.stop_address,s.address)
from public.route_stops s
where e.stop_id = s.id and (e.stop_name is null or e.stop_address is null);
alter table public.route_visit_events alter column stop_id drop not null;
alter table public.route_visit_events alter column arrived_at drop not null;
alter table public.route_visit_events drop constraint if exists route_visit_events_stop_id_fkey;
alter table public.route_visit_events
  add constraint route_visit_events_stop_id_fkey
  foreign key (stop_id) references public.route_stops(id) on delete set null;

create index if not exists route_track_sessions_route_user_idx
  on public.route_track_sessions(route_id,user_id,started_at desc);
create unique index if not exists route_track_sessions_one_open_per_user_route
  on public.route_track_sessions(route_id,user_id) where ended_at is null;
create index if not exists route_track_points_session_time_idx
  on public.route_track_points(session_id,recorded_at);
create index if not exists route_visit_events_session_stop_idx
  on public.route_visit_events(session_id,stop_id,created_at desc);
create index if not exists route_days_route_idx on public.route_days(route_id,day_number);
create index if not exists route_day_stops_day_idx on public.route_day_stops(day_id,position);

alter table public.route_track_sessions enable row level security;
alter table public.route_track_points enable row level security;
alter table public.route_visit_events enable row level security;
alter table public.route_days enable row level security;
alter table public.route_day_stops enable row level security;

-- Replace the existing permissive write policies rather than adding overlapping policies.
drop policy if exists route_track_sessions_select on public.route_track_sessions;
create policy route_track_sessions_select on public.route_track_sessions
for select to authenticated using (can_view_route(route_id));
drop policy if exists route_track_points_select on public.route_track_points;
create policy route_track_points_select on public.route_track_points
for select to authenticated using (exists (
  select 1 from public.route_track_sessions s
  where s.id = session_id and can_view_route(s.route_id)
));
drop policy if exists route_visit_events_select on public.route_visit_events;
create policy route_visit_events_select on public.route_visit_events
for select to authenticated using (can_view_route(route_id));

drop policy if exists route_track_sessions_insert on public.route_track_sessions;
create policy route_track_sessions_insert on public.route_track_sessions
for insert to authenticated with check (user_id = (select auth.uid()) and can_edit_route(route_id));
drop policy if exists route_track_sessions_update on public.route_track_sessions;
create policy route_track_sessions_update on public.route_track_sessions
for update to authenticated using (user_id = (select auth.uid()) and can_edit_route(route_id))
with check (user_id = (select auth.uid()) and can_edit_route(route_id));

drop policy if exists route_track_points_insert on public.route_track_points;
create policy route_track_points_insert on public.route_track_points
for insert to authenticated with check (exists (
  select 1 from public.route_track_sessions s
  where s.id = session_id and s.user_id = (select auth.uid())
    and s.ended_at is null and can_edit_route(s.route_id)
));

drop policy if exists route_visit_events_insert on public.route_visit_events;
create policy route_visit_events_insert on public.route_visit_events
for insert to authenticated with check (
  exists (
    select 1 from public.route_track_sessions s
    where s.id = route_visit_events.session_id
      and s.route_id = route_visit_events.route_id
      and s.user_id = (select auth.uid())
      and s.ended_at is null
      and can_edit_route(route_visit_events.route_id)
  )
  and (
    route_visit_events.stop_id is null
    or exists (
      select 1 from public.route_stops rs
      where rs.id = route_visit_events.stop_id
        and rs.route_id = route_visit_events.route_id
    )
  )
);
drop policy if exists route_visit_events_update on public.route_visit_events;
create policy route_visit_events_update on public.route_visit_events
for update to authenticated using (
  exists (
    select 1 from public.route_track_sessions s
    where s.id = route_visit_events.session_id
      and s.route_id = route_visit_events.route_id
      and s.user_id = (select auth.uid())
      and can_edit_route(route_visit_events.route_id)
  )
) with check (
  exists (
    select 1 from public.route_track_sessions s
    where s.id = route_visit_events.session_id
      and s.route_id = route_visit_events.route_id
      and s.user_id = (select auth.uid())
      and can_edit_route(route_visit_events.route_id)
  )
  and (
    route_visit_events.stop_id is null
    or exists (
      select 1 from public.route_stops rs
      where rs.id = route_visit_events.stop_id
        and rs.route_id = route_visit_events.route_id
    )
  )
);

drop policy if exists route_days_select on public.route_days;
create policy route_days_select on public.route_days
for select to authenticated using (can_view_route(route_id));
drop policy if exists route_days_insert on public.route_days;
create policy route_days_insert on public.route_days
for insert to authenticated with check (can_edit_route(route_id));
drop policy if exists route_days_update on public.route_days;
create policy route_days_update on public.route_days
for update to authenticated using (can_edit_route(route_id))
with check (can_edit_route(route_id));
drop policy if exists route_days_delete on public.route_days;
create policy route_days_delete on public.route_days
for delete to authenticated using (can_edit_route(route_id));

drop policy if exists route_day_stops_select on public.route_day_stops;
create policy route_day_stops_select on public.route_day_stops
for select to authenticated using (exists (
  select 1 from public.route_days d where d.id = day_id and can_view_route(d.route_id)
));
drop policy if exists route_day_stops_insert on public.route_day_stops;
create policy route_day_stops_insert on public.route_day_stops
for insert to authenticated with check (exists (
  select 1 from public.route_days d where d.id = day_id and can_edit_route(d.route_id)
));
drop policy if exists route_day_stops_update on public.route_day_stops;
create policy route_day_stops_update on public.route_day_stops
for update to authenticated using (exists (
  select 1 from public.route_days d where d.id = day_id and can_edit_route(d.route_id)
)) with check (exists (
  select 1 from public.route_days d where d.id = day_id and can_edit_route(d.route_id)
));
drop policy if exists route_day_stops_delete on public.route_day_stops;
create policy route_day_stops_delete on public.route_day_stops
for delete to authenticated using (exists (
  select 1 from public.route_days d where d.id = day_id and can_edit_route(d.route_id)
));

-- Keep privileged helper/trigger functions out of the anonymous Data API.
revoke execute on function public.accept_family_invite(text) from public, anon;
revoke execute on function public.can_edit_route(uuid) from public, anon;
revoke execute on function public.can_manage_family(uuid) from public, anon;
revoke execute on function public.can_view_route(uuid) from public, anon;
revoke execute on function public.create_family_invite(uuid,text,text) from public, anon;
revoke execute on function public.create_family(text) from public, anon;
revoke execute on function public.create_family_route(uuid,text,text,date,time,text) from public, anon;
revoke execute on function public.is_family_member(uuid) from public, anon;
revoke execute on function public.guard_route_scope() from public, anon, authenticated;
revoke execute on function public.sync_profile_from_auth() from public, anon, authenticated;
grant execute on function public.accept_family_invite(text) to authenticated;
grant execute on function public.can_edit_route(uuid) to authenticated;
grant execute on function public.can_manage_family(uuid) to authenticated;
grant execute on function public.can_view_route(uuid) to authenticated;
grant execute on function public.create_family_invite(uuid,text,text) to authenticated;
grant execute on function public.create_family(text) to authenticated;
grant execute on function public.create_family_route(uuid,text,text,date,time,text) to authenticated;
grant execute on function public.is_family_member(uuid) to authenticated;

grant select,insert on public.route_track_sessions to authenticated;
grant update(ended_at) on public.route_track_sessions to authenticated;
grant select,insert on public.route_track_points to authenticated;
grant select,insert on public.route_visit_events to authenticated;
grant update(departed_at) on public.route_visit_events to authenticated;
grant select,insert,update,delete on public.route_days,public.route_day_stops to authenticated;

-- SECURITY INVOKER: RLS policies remain in force inside these RPCs.
create or replace function public.replace_family_route_stops(p_route_id uuid,p_stops jsonb)
returns integer language plpgsql security invoker
set search_path = public
as $$
declare
  v_count integer := 0;
  s record;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then
    raise exception 'You are not allowed to edit this route';
  end if;
  if p_stops is null or jsonb_typeof(p_stops) <> 'array' then
    raise exception 'Stops must be supplied as a JSON array';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_stops) as x(id uuid)
    where x.id is not null group by x.id having count(*) > 1
  ) then raise exception 'Duplicate stop identifiers were supplied'; end if;

  delete from public.route_stops rs
  where rs.route_id = p_route_id
    and not exists (
      select 1 from jsonb_to_recordset(p_stops) as x(id uuid) where x.id = rs.id
    );
  update public.route_stops set position = position + 1000000 where route_id = p_route_id;

  for s in
    select * from jsonb_to_recordset(p_stops) as x(
      id uuid, position integer, name text, address text,
      latitude double precision, longitude double precision,
      arrival_time time, visit_minutes integer, opening_hours text,
      hours_source text, notes text, visited boolean,
      actual_arrival_at timestamptz, actual_departure_at timestamptz
    ) order by position
  loop
    if s.position is null or s.position < 0 or coalesce(trim(s.name),'') = '' or coalesce(trim(s.address),'') = '' then
      raise exception 'Each stop requires a valid position, name and address';
    end if;
    if s.id is null then
      insert into public.route_stops(route_id,position,name,address,latitude,longitude,arrival_time,visit_minutes,opening_hours,hours_source,notes,visited,actual_arrival_at,actual_departure_at)
      values (p_route_id,s.position,trim(s.name),trim(s.address),s.latitude,s.longitude,s.arrival_time,s.visit_minutes,s.opening_hours,s.hours_source,s.notes,coalesce(s.visited,false),s.actual_arrival_at,s.actual_departure_at);
    else
      update public.route_stops set
        position=s.position,name=trim(s.name),address=trim(s.address),
        latitude=s.latitude,longitude=s.longitude,arrival_time=s.arrival_time,
        visit_minutes=s.visit_minutes,opening_hours=s.opening_hours,
        hours_source=s.hours_source,notes=s.notes,visited=coalesce(s.visited,visited),
        actual_arrival_at=coalesce(s.actual_arrival_at,actual_arrival_at),
        actual_departure_at=coalesce(s.actual_departure_at,actual_departure_at)
      where id=s.id and route_id=p_route_id;
      if not found then raise exception 'Stop % does not belong to this route',s.id; end if;
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.replace_family_route_stops(uuid,jsonb) from public;
grant execute on function public.replace_family_route_stops(uuid,jsonb) to authenticated;

create or replace function public.replace_route_day_plan(p_route_id uuid,p_days jsonb)
returns boolean language plpgsql security invoker
set search_path = public
as $$
declare
  d jsonb;
  v_day_id uuid;
  s jsonb;
  v_stop_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then
    raise exception 'You are not allowed to edit this route';
  end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' then
    raise exception 'Days must be supplied as a JSON array';
  end if;

  for d in select value from jsonb_array_elements(p_days)
  loop
    for s in select value from jsonb_array_elements(coalesce(d->'stops','[]'::jsonb))
    loop
      v_stop_id := nullif(s->>'stop_id','')::uuid;
      if v_stop_id is null or not exists (
        select 1 from public.route_stops rs where rs.id=v_stop_id and rs.route_id=p_route_id
      ) then raise exception 'A day references a stop outside this route'; end if;
    end loop;
  end loop;

  delete from public.route_days where route_id=p_route_id;
  for d in select value from jsonb_array_elements(p_days)
  loop
    insert into public.route_days(route_id,day_number,travel_date,title,start_time,end_time,time_budget_minutes)
    values (
      p_route_id,(d->>'day_number')::integer,nullif(d->>'travel_date','')::date,
      coalesce(nullif(d->>'title',''),'Day '||(d->>'day_number')),
      coalesce(nullif(d->>'start_time','')::time,'10:00'::time),
      coalesce(nullif(d->>'end_time','')::time,'18:00'::time),
      coalesce(nullif(d->>'time_budget_minutes','')::integer,480)
    ) returning id into v_day_id;
    for s in select value from jsonb_array_elements(coalesce(d->'stops','[]'::jsonb))
    loop
      insert into public.route_day_stops(day_id,stop_id,position,planned_arrival,status)
      values (
        v_day_id,(s->>'stop_id')::uuid,(s->>'position')::integer,
        nullif(s->>'planned_arrival','')::time,
        coalesce(nullif(s->>'status',''),'planned')
      );
    end loop;
  end loop;
  return true;
end;
$$;
revoke all on function public.replace_route_day_plan(uuid,jsonb) from public;
grant execute on function public.replace_route_day_plan(uuid,jsonb) to authenticated;

commit;
