-- How long people usually stay: only a sum of minutes and a number of visits for a place.
-- Whose visits they were and when is not written down.
alter table public.places add column if not exists visits integer not null default 0 check (visits >= 0);
alter table public.places add column if not exists minutes integer not null default 0 check (minutes >= 0);

-- Said only after three visits, to the nearest five minutes.
create or replace function public.usual_stay(p_visits integer, p_minutes integer)
returns integer language sql immutable set search_path = '' as $$
  select case when p_visits >= 3 then greatest(5, (round(p_minutes::numeric / p_visits / 5) * 5)::integer) end;
$$;

-- Adds visits of 5 minutes to 6 hours to places that are already known; says how many were counted.
create or replace function public.record_visits(p_visits jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v_visit jsonb; v_minutes numeric; v_done integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_visits) is distinct from 'array' or jsonb_array_length(p_visits) > 30 then raise exception 'Invalid visits'; end if;
  for v_visit in select value from jsonb_array_elements(p_visits) loop
    if jsonb_typeof(v_visit->'minutes') is distinct from 'number' then continue; end if;
    v_minutes := round((v_visit->>'minutes')::numeric);
    if v_minutes not between 5 and 360 then continue; end if;
    update public.places set visits = visits + 1, minutes = minutes + v_minutes::integer where osm = v_visit->>'osm';
    if found then v_done := v_done + 1; end if;
  end loop;
  return v_done;
end;
$$;

-- {"W1": 50, ...} for the places that have a usual time.
create or replace function public.usual_times(p_osm jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_osm) is distinct from 'array' or jsonb_array_length(p_osm) > 200 then raise exception 'Invalid places'; end if;
  return (select coalesce(jsonb_object_agg(p.osm, public.usual_stay(p.visits, p.minutes)), '{}'::jsonb)
    from public.places p where p.osm in (select jsonb_array_elements_text(p_osm)) and p.visits >= 3);
end;
$$;

-- The same list as before, now with the usual time where there is one.
create or replace function public.known_places(p_points jsonb, p_radius integer default 1500)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_list jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_points) is distinct from 'array' or jsonb_array_length(p_points) not between 1 and 25 then raise exception 'Invalid points'; end if;
  if p_radius is null or p_radius not between 50 and 5000 then raise exception 'Invalid radius'; end if;
  with point as (
    select (value->>'lat')::double precision lat, (value->>'lon')::double precision lon from jsonb_array_elements(p_points)
  ), near as (
    select p.osm, p.name, p.lat, p.lon, p.type, public.usual_stay(p.visits, p.minutes) stay,
      min(111195 * sqrt(power(p.lat - q.lat, 2) + power((p.lon - q.lon) * cos(radians(q.lat)), 2))) away
    from point q join public.places p
      on p.lat between q.lat - p_radius / 111195.0 and q.lat + p_radius / 111195.0
      and p.lon between q.lon - p_radius / (111195.0 * greatest(.1, cos(radians(q.lat)))) and q.lon + p_radius / (111195.0 * greatest(.1, cos(radians(q.lat))))
    group by p.osm
  ), best as (select * from near where away <= p_radius order by away, osm limit 60)
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('osm', osm, 'name', name, 'lat', lat, 'lon', lon, 'type', type, 'stay', stay)) order by away, osm), '[]'::jsonb) into v_list from best;
  return v_list;
end;
$$;
revoke execute on function public.usual_stay(integer, integer) from public, anon, authenticated;
revoke execute on function public.record_visits(jsonb), public.usual_times(jsonb), public.known_places(jsonb, integer) from public, anon;
grant execute on function public.record_visits(jsonb), public.usual_times(jsonb), public.known_places(jsonb, integer) to authenticated;
