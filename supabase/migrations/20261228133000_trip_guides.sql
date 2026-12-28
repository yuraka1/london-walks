-- Guides for the common stops of a trip: made by one crew, read by all of them.
-- Kept by the name and address of the stop, because saving the plan writes its stops anew.
create table if not exists public.trip_guides (
  trip_id uuid not null references public.trips(id) on delete cascade,
  place text not null check (char_length(place) between 1 and 700),
  crew_id uuid references public.trip_crews(id) on delete set null,
  guide jsonb not null check (jsonb_typeof(guide) = 'object' and octet_length(guide::text) <= 60000),
  made_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (trip_id, place)
);
create index if not exists trip_guides_crew_idx on public.trip_guides(crew_id);
create index if not exists trip_guides_user_idx on public.trip_guides(made_by);
alter table public.trip_guides enable row level security;
revoke all on public.trip_guides from public, anon, authenticated;

-- Is this a stop for everybody? The private places of a crew never get here.
create or replace function public.trip_common_place(p_trip uuid, p_place text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trip_stops s where s.trip_id = p_trip and s.crew_id is null and s.name || '|' || coalesce(nullif(s.address, ''), s.name) = p_place);
$$;

create or replace function public.my_trip_guides(p_trip uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', g.place, 'guide', g.guide, 'crew', c.name, 'mine', g.crew_id is not null and g.crew_id = public.trip_crew_of(p_trip))), '[]'::jsonb)
  from public.trip_guides g left join public.trip_crews c on c.id = g.crew_id
  where g.trip_id = p_trip and public.trip_crew_of(p_trip) is not null and public.trip_common_place(p_trip, g.place);
$$;

-- False when another crew has already made the guide: theirs stays, nobody writes over it.
create or replace function public.save_trip_guide(p_trip uuid, p_place text, p_guide jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_crew uuid := public.trip_crew_of(p_trip);
begin
  if v_crew is null then raise exception 'You are not in this trip'; end if;
  if not public.trip_my_crew(v_crew) then raise exception 'A grown-up of your crew shares guides'; end if;
  if not public.trip_common_place(p_trip, p_place) then raise exception 'This place is not in the common plan'; end if;
  insert into public.trip_guides as g (trip_id, place, crew_id, guide, made_by) values (p_trip, p_place, v_crew, p_guide, auth.uid())
  on conflict (trip_id, place) do update set guide = excluded.guide, crew_id = excluded.crew_id, made_by = excluded.made_by, updated_at = now()
    where g.crew_id is null or g.crew_id = excluded.crew_id;
  return found;
end;
$$;
revoke execute on function public.trip_common_place(uuid, text) from public, anon, authenticated;
revoke execute on function public.my_trip_guides(uuid), public.save_trip_guide(uuid, text, jsonb) from public, anon;
grant execute on function public.my_trip_guides(uuid), public.save_trip_guide(uuid, text, jsonb) to authenticated;
