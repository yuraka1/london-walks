-- Places the app has already found on OpenStreetMap, shared by everybody who uses it.
-- Nothing here says who found a place or when, and no names of walks, notes or hotels get in.
create table if not exists public.places (
  osm text primary key check (osm ~ '^[NWR][1-9][0-9]{0,14}$'),
  name text not null check (char_length(name) between 2 and 120 and name = btrim(name)),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  type text not null check (type in (
    'tourism=museum','tourism=gallery','tourism=viewpoint','tourism=attraction','tourism=artwork','tourism=zoo','tourism=theme_park','tourism=aquarium',
    'historic=castle','historic=monument','historic=memorial','historic=ruins','historic=church','historic=city_gate',
    'amenity=place_of_worship','amenity=theatre','amenity=cinema','amenity=restaurant','amenity=cafe','amenity=pub','amenity=bar','amenity=fast_food',
    'leisure=park','leisure=garden','leisure=nature_reserve','natural=beach','natural=peak','natural=cliff','natural=cape','man_made=pier','place=square'))
);
create index if not exists places_lat_idx on public.places(lat, lon);
alter table public.places enable row level security;
revoke all on public.places from public, anon, authenticated;

-- Writes down new places and says how many were new. A place that is already here stays as it is.
create or replace function public.remember_places(p_places jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v_place jsonb; v_new integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_places) is distinct from 'array' or jsonb_array_length(p_places) > 60 then raise exception 'Invalid places'; end if;
  for v_place in select value from jsonb_array_elements(p_places) loop
    begin
      insert into public.places (osm, name, lat, lon, type)
        values (v_place->>'osm', btrim(v_place->>'name'), (v_place->>'lat')::double precision, (v_place->>'lon')::double precision, v_place->>'type')
        on conflict (osm) do nothing;
      if found then v_new := v_new + 1; end if;
    exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then null; -- a hotel, a home or a broken line is left out
    end;
  end loop;
  return v_new;
end;
$$;

-- Known places around up to 25 points, the nearest first. The points are not kept.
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
    select p.osm, p.name, p.lat, p.lon, p.type,
      min(111195 * sqrt(power(p.lat - q.lat, 2) + power((p.lon - q.lon) * cos(radians(q.lat)), 2))) away
    from point q join public.places p
      on p.lat between q.lat - p_radius / 111195.0 and q.lat + p_radius / 111195.0
      and p.lon between q.lon - p_radius / (111195.0 * greatest(.1, cos(radians(q.lat)))) and q.lon + p_radius / (111195.0 * greatest(.1, cos(radians(q.lat))))
    group by p.osm
  ), best as (select * from near where away <= p_radius order by away, osm limit 60)
  select coalesce(jsonb_agg(jsonb_build_object('osm', osm, 'name', name, 'lat', lat, 'lon', lon, 'type', type) order by away, osm), '[]'::jsonb) into v_list from best;
  return v_list;
end;
$$;
revoke execute on function public.remember_places(jsonb), public.known_places(jsonb, integer) from public, anon;
grant execute on function public.remember_places(jsonb), public.known_places(jsonb, integer) to authenticated;
