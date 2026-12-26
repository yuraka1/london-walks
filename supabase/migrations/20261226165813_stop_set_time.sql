-- A stop where the person must be at arrival_time (a table, a train, a meeting), and how late is still fine.
-- Existing stops keep arrival_time as a plan only.
alter table public.route_stops
  add column if not exists time_fixed boolean not null default false,
  add column if not exists late_ok_minutes integer check (late_ok_minutes is null or late_ok_minutes between 0 and 240);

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
      actual_arrival_at timestamptz, actual_departure_at timestamptz,
      skip_status text, time_fixed boolean, late_ok_minutes integer
    ) order by position
  loop
    if s.position is null or s.position < 0 or coalesce(trim(s.name),'') = '' or coalesce(trim(s.address),'') = '' then
      raise exception 'Each stop requires a valid position, name and address';
    end if;
    if s.id is null then
      insert into public.route_stops(route_id,position,name,address,latitude,longitude,arrival_time,visit_minutes,opening_hours,hours_source,notes,visited,actual_arrival_at,actual_departure_at,skip_status,time_fixed,late_ok_minutes)
      values (p_route_id,s.position,trim(s.name),trim(s.address),s.latitude,s.longitude,s.arrival_time,s.visit_minutes,s.opening_hours,s.hours_source,s.notes,coalesce(s.visited,false),s.actual_arrival_at,s.actual_departure_at,
        case when coalesce(s.visited,false) then null else nullif(s.skip_status,'') end,
        coalesce(s.time_fixed,false),s.late_ok_minutes);
    else
      update public.route_stops set
        position=s.position,name=trim(s.name),address=trim(s.address),
        latitude=s.latitude,longitude=s.longitude,arrival_time=s.arrival_time,
        visit_minutes=s.visit_minutes,opening_hours=s.opening_hours,
        hours_source=s.hours_source,notes=s.notes,visited=coalesce(s.visited,visited),
        actual_arrival_at=coalesce(s.actual_arrival_at,actual_arrival_at),
        actual_departure_at=coalesce(s.actual_departure_at,actual_departure_at),
        -- '' puts the stop back in the route; a missing value (older app) changes nothing.
        skip_status=case when coalesce(s.visited,visited) then null when s.skip_status is null then skip_status else nullif(s.skip_status,'') end,
        -- An older app does not send these, so its saves keep them.
        time_fixed=coalesce(s.time_fixed,time_fixed),late_ok_minutes=coalesce(s.late_ok_minutes,late_ok_minutes)
      where id=s.id and route_id=p_route_id;
      if not found then raise exception 'Stop % does not belong to this route',s.id; end if;
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.replace_family_route_stops(uuid,jsonb) from public, anon;
grant execute on function public.replace_family_route_stops(uuid,jsonb) to authenticated;
