-- Where a crew goes after the last stop of a day: to the car, the hotel, the train or another place.
-- A row is here only while the crew itself lets the others see it. The car and the hotel are never named.
create table if not exists public.trip_ends (
  crew_id uuid not null references public.trip_crews(id) on delete cascade,
  day integer not null check (day between 1 and 60),
  kind text not null check (kind in ('car', 'hotel', 'train', 'place')),
  place text not null default '' check (char_length(place) <= 120),
  primary key (crew_id, day)
);
alter table public.trip_ends enable row level security;
revoke all on public.trip_ends from public, anon, authenticated;

-- An empty kind takes it back.
create or replace function public.say_trip_end(p_trip uuid, p_day integer, p_kind text, p_place text default '')
returns boolean language plpgsql security definer set search_path = public as $$
declare v_crew uuid := public.trip_crew_of(p_trip);
begin
  if v_crew is null then raise exception 'You are not in this trip'; end if;
  if not public.trip_my_crew(v_crew) then raise exception 'A grown-up of your crew decides'; end if;
  if p_day is null or p_day not between 1 and 60 then raise exception 'Choose a day of the trip'; end if;
  if coalesce(p_kind, '') = '' then
    delete from public.trip_ends where crew_id = v_crew and day = p_day;
    return false;
  end if;
  if p_kind not in ('car', 'hotel', 'train', 'place') then raise exception 'Say where you go'; end if;
  insert into public.trip_ends (crew_id, day, kind, place)
    values (v_crew, p_day, p_kind, case when p_kind in ('train', 'place') then left(btrim(coalesce(p_place, '')), 120) else '' end)
    on conflict (crew_id, day) do update set kind = excluded.kind, place = excluded.place;
  return true;
end;
$$;

create or replace function public.my_trip_ends()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('trip', c.trip_id, 'crew', c.id, 'day', e.day, 'kind', e.kind, 'place', e.place) order by e.day, c.created_at), '[]'::jsonb)
  from (select p.trip_id from public.trip_people p where p.user_id = auth.uid()
    union
    select x.trip_id from public.trip_crews x join public.family_members f on f.family_id = x.family_id where f.user_id = auth.uid()) m
  join public.trip_crews c on c.trip_id = m.trip_id
  join public.trip_ends e on e.crew_id = c.id
  where auth.uid() is not null and c.status = 'in' and public.trip_crew_of(m.trip_id) is not null;
$$;
revoke execute on function public.say_trip_end(uuid, integer, text, text), public.my_trip_ends() from public, anon;
grant execute on function public.say_trip_end(uuid, integer, text, text), public.my_trip_ends() to authenticated;
