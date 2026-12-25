-- Persist visit progress for family routes.
alter table public.route_stops
  add column if not exists visited boolean not null default false;

create or replace function public.replace_family_route_stops(
  p_route_id uuid,
  p_stops jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_route_id is null or not public.can_edit_route(p_route_id) then
    raise exception 'You are not allowed to edit this route';
  end if;

  if p_stops is null or jsonb_typeof(p_stops) <> 'array' then
    raise exception 'Stops must be supplied as a JSON array';
  end if;

  delete from public.route_stops where route_id = p_route_id;

  insert into public.route_stops (
    route_id, position, name, address, latitude, longitude,
    arrival_time, visit_minutes, opening_hours, hours_source, notes, visited
  )
  select
    p_route_id, s.position, s.name, s.address, s.latitude, s.longitude,
    s.arrival_time, s.visit_minutes, s.opening_hours, s.hours_source, s.notes,
    coalesce(s.visited, false)
  from jsonb_to_recordset(p_stops) as s(
    position integer,
    name text,
    address text,
    latitude double precision,
    longitude double precision,
    arrival_time time,
    visit_minutes integer,
    opening_hours text,
    hours_source text,
    notes text,
    visited boolean
  );

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.replace_family_route_stops(uuid,jsonb) from public;
grant execute on function public.replace_family_route_stops(uuid,jsonb) to authenticated;
