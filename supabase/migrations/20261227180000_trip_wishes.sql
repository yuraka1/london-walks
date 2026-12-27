-- What the crews would like to do on a trip, and one answer per crew: yes, don't mind or no.
-- "No" means "we do not go", it never forbids a wish to the others. No answer is not the same as "don't mind".
-- The tables are closed, like the other trip tables: people reach them only through the functions below.
create table if not exists public.trip_wishes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  crew_id uuid not null references public.trip_crews(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 120),
  -- A child's wish is seen by the other crews only after a grown-up of the crew answered "yes" or "don't mind".
  shown boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.trip_wish_votes (
  wish_id uuid not null references public.trip_wishes(id) on delete cascade,
  crew_id uuid not null references public.trip_crews(id) on delete cascade,
  answer text not null check (answer in ('yes','either','no')),
  user_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (wish_id, crew_id)
);
create index if not exists trip_wishes_trip_idx on public.trip_wishes(trip_id);
create index if not exists trip_wishes_crew_idx on public.trip_wishes(crew_id);
create index if not exists trip_wishes_user_idx on public.trip_wishes(user_id);
create index if not exists trip_wish_votes_crew_idx on public.trip_wish_votes(crew_id);
create index if not exists trip_wish_votes_user_idx on public.trip_wish_votes(user_id);
alter table public.trip_wishes enable row level security;
alter table public.trip_wish_votes enable row level security;
revoke all on public.trip_wishes, public.trip_wish_votes from public, anon, authenticated;

-- The crew in which the signed-in person takes part in this trip. Null while they are still asking.
create or replace function public.trip_crew_of(p_trip uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select x.id from (
    select c.id, 1 as n from public.trip_people p join public.trip_crews c on c.id = p.crew_id
    where p.trip_id = p_trip and p.user_id = auth.uid() and p.status = 'in' and c.status = 'in'
    union all
    select c.id, 2 from public.trip_crews c
    where c.trip_id = p_trip and c.status = 'in' and c.family_id is not null and public.is_family_member(c.family_id)
  ) x order by x.n limit 1;
$$;

-- All wishes the person may see, for all their trips. Other crews see the name of the crew, never of the person.
create or replace function public.my_trip_wishes()
returns jsonb language sql stable security definer set search_path = public as $$
  with mine as (
    select t.trip_id, public.trip_crew_of(t.trip_id) as crew_id from (
      select p.trip_id from public.trip_people p where p.user_id = auth.uid()
      union
      select c.trip_id from public.trip_crews c join public.family_members m on m.family_id = c.family_id where m.user_id = auth.uid()
    ) t where auth.uid() is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', w.id, 'trip', w.trip_id, 'title', w.title, 'crew', w.crew_id, 'shown', w.shown,
      'own', coalesce(w.user_id = auth.uid(), false),
      'by', case when w.crew_id = m.crew_id then (select f.display_name from public.profiles f where f.user_id = w.user_id) end,
      'votes', coalesce((select jsonb_object_agg(v.crew_id, v.answer) from public.trip_wish_votes v where v.wish_id = w.id), '{}'::jsonb)
    ) order by w.created_at desc, w.id), '[]'::jsonb)
  from mine m join public.trip_wishes w on w.trip_id = m.trip_id
  where m.crew_id is not null and (w.shown or w.crew_id = m.crew_id);
$$;

create or replace function public.add_trip_wish(p_trip uuid, p_title text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_crew uuid := public.trip_crew_of(p_trip); v_speaks boolean; v_title text := regexp_replace(trim(coalesce(p_title, '')), '\s+', ' ', 'g'); v_id uuid; v_from uuid;
begin
  if v_crew is null then raise exception 'You are not in this trip'; end if;
  if char_length(v_title) not between 1 and 120 then raise exception 'Write your wish in up to 120 letters'; end if;
  perform 1 from public.trips where id = p_trip for update; -- the same wish from two phones at once stays one wish
  v_speaks := public.trip_my_crew(v_crew);
  select id, crew_id into v_id, v_from from public.trip_wishes
  where trip_id = p_trip and lower(title) = lower(v_title) and (shown or crew_id = v_crew) order by shown desc limit 1;
  if v_id is null then
    if (select count(*) from public.trip_wishes where trip_id = p_trip) >= 200 or (select count(*) from public.trip_wishes where trip_id = p_trip and crew_id = v_crew) >= 50 then
      raise exception 'There are too many wishes. Take some back first';
    end if;
    insert into public.trip_wishes(trip_id, crew_id, user_id, title, shown) values (p_trip, v_crew, auth.uid(), v_title, v_speaks) returning id into v_id;
  elsif not v_speaks then raise exception 'This wish is already there';
  end if;
  -- A grown-up who writes a wish, or writes it again, wants it.
  if v_speaks then perform public.vote_trip_wish(v_id, 'yes'); end if;
  return v_id;
end;
$$;

-- One answer per crew, given by a grown-up of it. Null takes the answer back.
create or replace function public.vote_trip_wish(p_wish uuid, p_answer text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_wish public.trip_wishes%rowtype; v_crew uuid;
begin
  select * into v_wish from public.trip_wishes where id = p_wish;
  if found then v_crew := public.trip_crew_of(v_wish.trip_id); end if;
  if v_crew is null or not (v_wish.shown or v_wish.crew_id = v_crew) then raise exception 'This wish is not there any more'; end if;
  if not public.trip_my_crew(v_crew) then raise exception 'A grown-up of your crew answers'; end if;
  if p_answer is null then delete from public.trip_wish_votes where wish_id = p_wish and crew_id = v_crew; return true; end if;
  if p_answer not in ('yes','either','no') then raise exception 'Choose yes, don''t mind or no'; end if;
  insert into public.trip_wish_votes(wish_id, crew_id, answer, user_id) values (p_wish, v_crew, p_answer, auth.uid())
  on conflict (wish_id, crew_id) do update set answer = excluded.answer, user_id = excluded.user_id, updated_at = now();
  if v_wish.crew_id = v_crew and not v_wish.shown and p_answer <> 'no' then update public.trip_wishes set shown = true where id = p_wish; end if;
  return true;
end;
$$;

-- The person who wrote it, a grown-up of the same crew, or the organiser once the others can see it.
create or replace function public.drop_trip_wish(p_wish uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_wish public.trip_wishes%rowtype; v_crew uuid;
begin
  select * into v_wish from public.trip_wishes where id = p_wish;
  if not found then return false; end if;
  v_crew := public.trip_crew_of(v_wish.trip_id);
  if v_crew is null or not coalesce(v_wish.user_id = auth.uid() or (v_wish.crew_id = v_crew and public.trip_my_crew(v_crew)) or (v_wish.shown and public.trip_can_run(v_wish.trip_id)), false) then
    raise exception 'Only the crew that wrote it can take it back';
  end if;
  delete from public.trip_wishes where id = p_wish;
  return true;
end;
$$;

revoke execute on function public.trip_crew_of(uuid) from public, anon, authenticated;
revoke execute on function public.my_trip_wishes(), public.add_trip_wish(uuid,text), public.vote_trip_wish(uuid,text), public.drop_trip_wish(uuid) from public, anon;
grant execute on function public.my_trip_wishes(), public.add_trip_wish(uuid,text), public.vote_trip_wish(uuid,text), public.drop_trip_wish(uuid) to authenticated;
