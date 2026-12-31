-- What guides make: places of their own, stories and audio about places, and tours that put them in an order. docs/GUIDE_CONTENT.md
--   guide_places   where something is, and how long a visit takes without listening to anything
--   guide_content  a story to read or a sound to hear at a place, and how long that takes
--   guide_tours    an ordered list of places and content; every part is needed or can be left out
--   guide_access   who may have what is not for everybody
-- Free for everybody or closed: there is no price, no wallet and no way to buy here. Content is put in by the owner of the project; the app only reads.
-- The tables are closed, only the functions reach them. Safe to run again. Way back: supabase/rollback/20270105_guide_content.sql

-- A place of a guide is not put into public.places: that list is given to everybody who plans near it, and the place of an exclusive tour
-- must not be. osm says which place of that list it is, when it is one that everybody knows.
create table if not exists public.guide_places (
  id uuid primary key default gen_random_uuid(),
  osm text references public.places(osm) on delete restrict,
  creator_id uuid references public.creators(id) on delete restrict,      -- empty: ours
  name text not null check (char_length(name) between 2 and 120 and name = btrim(name)),
  address text not null default '' check (char_length(address) <= 300),
  city text not null check (char_length(city) between 1 and 100 and city = btrim(city)),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  kind text not null default 'sight' check (kind in ('museum', 'castle', 'church', 'show', 'food', 'shop', 'park', 'outside', 'fun', 'sight')),
  indoors boolean not null default false,
  about text not null default '' check (char_length(about) <= 300),
  visit_minutes integer not null check (visit_minutes between 0 and 600),  -- being there, without the stories
  hours jsonb check (hours is null or jsonb_typeof(hours) = 'object'),     -- {"0": null, "1": ["10:00", "18:00"]}: 0 is Sunday, null is closed, a missing day is not known
  visibility text not null default 'public' check (visibility in ('public', 'exclusive', 'premium')),
  published_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists guide_places_lat_idx on public.guide_places(lat, lon);
create index if not exists guide_places_osm_idx on public.guide_places(osm);
create index if not exists guide_places_creator_idx on public.guide_places(creator_id);

-- The creator is the one of the terms, as with the audio: nothing can be published by somebody who has agreed to nothing.
create table if not exists public.guide_content (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.guide_places(id) on delete restrict,
  terms_id uuid not null references public.creator_terms(id) on delete restrict,
  kind text not null check (kind in ('story', 'audio')),
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  audience text not null default 'general' check (audience in ('children', 'adults', 'general')),
  topic text not null check (char_length(topic) between 1 and 40 and topic = btrim(topic)),
  title text not null check (char_length(title) between 1 and 120 and title = btrim(title)),
  body text check (char_length(body) between 1 and 12000),                 -- of a story
  audio_id uuid references public.audio_fragments(id) on delete restrict,  -- of a sound; its versions and its file stay where they are
  seconds integer not null check (seconds between 5 and 3600),             -- listening or reading, without the visit
  -- When it is taken in: while looking at the place, before or after it with nothing else, or on the way there.
  heard text not null default 'here' check (heard in ('here', 'apart', 'way')),
  visibility text not null default 'public' check (visibility in ('public', 'exclusive', 'premium')),
  published_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, place_id),
  check ((kind = 'story') = (body is not null) and (kind = 'audio') = (audio_id is not null))
);
create index if not exists guide_content_place_idx on public.guide_content(place_id);
create index if not exists guide_content_terms_idx on public.guide_content(terms_id);
create index if not exists guide_content_audio_idx on public.guide_content(audio_id);

create table if not exists public.guide_tours (
  id uuid primary key default gen_random_uuid(),
  terms_id uuid not null references public.creator_terms(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 120 and title = btrim(title)),
  about text not null default '' check (char_length(about) <= 600),
  city text not null check (char_length(city) between 1 and 100 and city = btrim(city)),
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  visibility text not null default 'public' check (visibility in ('public', 'exclusive', 'premium')),
  published_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists guide_tours_terms_idx on public.guide_tours(terms_id);
create index if not exists guide_tours_city_idx on public.guide_tours(lower(city));

-- One part is a place, or one thing to read or hear at it. Several parts one after the other at the same place are one stop.
create table if not exists public.guide_tour_parts (
  tour_id uuid not null references public.guide_tours(id) on delete cascade,
  n integer not null check (n between 1 and 80),
  place_id uuid not null references public.guide_places(id) on delete restrict,
  content_id uuid,
  needed boolean not null default true,
  visit_minutes integer check (visit_minutes between 0 and 600),           -- shorter or longer than usual on this tour
  primary key (tour_id, n),
  foreign key (content_id, place_id) references public.guide_content(id, place_id) on delete restrict -- never something about another place
);
create index if not exists guide_tour_parts_place_idx on public.guide_tour_parts(place_id);
create index if not exists guide_tour_parts_content_idx on public.guide_tour_parts(content_id, place_id);

-- One person or one family may have one tour, one place or one content. A tour opens everything that is in it.
create table if not exists public.guide_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  family_id uuid references public.families(id) on delete cascade,
  tour_id uuid references public.guide_tours(id) on delete cascade,
  content_id uuid references public.guide_content(id) on delete cascade,
  place_id uuid references public.guide_places(id) on delete cascade,
  reason text not null default 'given' check (char_length(reason) between 1 and 60),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  check (num_nonnulls(user_id, family_id) = 1 and num_nonnulls(tour_id, content_id, place_id) = 1)
);
create index if not exists guide_access_user_idx on public.guide_access(user_id);
create index if not exists guide_access_family_idx on public.guide_access(family_id);
create index if not exists guide_access_tour_idx on public.guide_access(tour_id);
create index if not exists guide_access_content_idx on public.guide_access(content_id);
create index if not exists guide_access_place_idx on public.guide_access(place_id);

alter table public.guide_places enable row level security;
alter table public.guide_content enable row level security;
alter table public.guide_tours enable row level security;
alter table public.guide_tour_parts enable row level security;
alter table public.guide_access enable row level security;
revoke all on public.guide_places, public.guide_content, public.guide_tours, public.guide_tour_parts, public.guide_access from public, anon, authenticated;

-- What has been published is what people have heard: it is withdrawn, not rewritten. Who may see it can change.
create or replace function public.guide_content_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'Published content is not deleted. Withdraw it'; end if;
  if old.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at
     or (to_jsonb(new) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard') is distinct from (to_jsonb(old) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard') then
    raise exception 'Published content is not changed. Make a new one';
  end if;
  return new;
end;
$$;
drop trigger if exists guide_content_stays on public.guide_content;
create trigger guide_content_stays before update or delete on public.guide_content for each row execute function public.guide_content_stays();

-- The one place that decides who may have something. Nobody signed in: only what is for everybody.
create or replace function public.guide_may(p_user uuid, p_visibility text, p_tour uuid, p_content uuid, p_place uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_visibility = 'public' or p_user is not null and exists (
    select 1 from public.guide_access a
    where (a.user_id = p_user or exists (select 1 from public.family_members m where m.family_id = a.family_id and m.user_id = p_user))
      and a.starts_at <= now() and (a.ends_at is null or a.ends_at > now())
      and (a.tour_id = p_tour or a.content_id = p_content or a.place_id = p_place
        or a.tour_id is not null and p_tour is null and exists (select 1 from public.guide_tour_parts t where t.tour_id = a.tour_id and (t.content_id = p_content or t.place_id = p_place))));
$$;

-- One content as the app sees it. Without the right to it: how long it takes and, when it is premium, its title. Never what it says.
create or replace function public.guide_piece(p_user uuid, p_content uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'kind', c.kind, 'title', case when m.may or c.visibility = 'premium' then c.title else '' end, 'by', k.name, 'lang', c.lang, 'audience', c.audience, 'topic', c.topic, 'heard', c.heard,
      'seconds', case when c.kind = 'audio' then v.seconds else c.seconds end, 'visibility', c.visibility, 'locked', not m.may)
    || case when m.may and c.kind = 'story' then jsonb_build_object('body', c.body) else '{}'::jsonb end
    || case when m.may and c.kind = 'audio' then jsonb_build_object('audio', c.audio_id, 'version', v.id, 'file', v.file) else '{}'::jsonb end
  from public.guide_content c join public.creator_terms t on t.id = c.terms_id join public.creators k on k.id = t.creator_id
    left join lateral (select x.* from public.audio_versions x where x.fragment_id = c.audio_id and x.published_at <= now() order by x.number desc limit 1) v on true,
    lateral (select public.guide_may(p_user, c.visibility, null, c.id, null) may) m
  where c.id = p_content and c.published_at <= now() and c.withdrawn_at is null and (c.kind = 'story' or v.id is not null and v.withdrawn_at is null);
$$;

-- Tours of a town. An exclusive one is shown only to those who have it. A premium one is shown to all, closed: nothing can be bought yet.
create or replace function public.guide_tours_for(p_user uuid, p_city text, p_lat double precision, p_lon double precision)
returns jsonb language sql stable security definer set search_path = '' as $$
  with seen as (
    select t.*, k.name by_name, public.guide_may(p_user, t.visibility, t.id, null, null) may
      from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id
      where t.published_at <= now() and t.withdrawn_at is null
  ), sums as (
    select s.id, count(distinct p.place_id) places, avg(g.lat) lat, avg(g.lon) lon,
        (select coalesce(sum(x.visit), 0) from (select distinct on (q.place_id) coalesce(q.visit_minutes, h.visit_minutes) visit from public.guide_tour_parts q join public.guide_places h on h.id = q.place_id where q.tour_id = s.id order by q.place_id, q.visit_minutes nulls last) x) visit,
        (select coalesce(sum(c.seconds), 0) from public.guide_content c where c.withdrawn_at is null and c.published_at <= now() and c.id in (select q.content_id from public.guide_tour_parts q where q.tour_id = s.id)) seconds
      from seen s join public.guide_tour_parts p on p.tour_id = s.id join public.guide_places g on g.id = p.place_id group by s.id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'about', s.about, 'by', s.by_name, 'city', s.city, 'lang', s.lang, 'visibility', s.visibility, 'locked', not s.may,
      'places', u.places, 'visitMinutes', u.visit, 'contentSeconds', u.seconds) order by s.may desc, s.title, s.id), '[]'::jsonb)
    from seen s join sums u on u.id = s.id
    where (s.may or s.visibility = 'premium') and (char_length(btrim(p_city)) >= 2 and strpos(lower(p_city), lower(s.city)) > 0
      or p_lat is not null and p_lon is not null and abs(u.lat - p_lat) < 0.3 and abs(u.lon - p_lon) * cos(radians(p_lat)) < 0.3);
$$;

-- One tour with everything in it. Nothing for somebody who may not have it; a part that is closed stands there without its text or its place.
create or replace function public.guide_tour_for(p_user uuid, p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'title', t.title, 'about', t.about, 'by', k.name, 'city', t.city, 'lang', t.lang, 'visibility', t.visibility, 'parts', (
      select coalesce(jsonb_agg(jsonb_build_object('n', p.n, 'needed', p.needed, 'visit', coalesce(p.visit_minutes, g.visit_minutes), 'place',
          case when g.published_at <= now() and g.withdrawn_at is null and public.guide_may(p_user, g.visibility, null, null, g.id) then
            jsonb_build_object('id', g.id, 'name', g.name, 'address', g.address, 'lat', g.lat, 'lon', g.lon, 'kind', g.kind, 'indoors', g.indoors, 'about', g.about, 'hours', g.hours, 'osm', g.osm) end,
          'content', public.guide_piece(p_user, p.content_id)) order by p.n), '[]'::jsonb)
      from public.guide_tour_parts p join public.guide_places g on g.id = p.place_id where p.tour_id = t.id))
  from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id
  where t.id = p_tour and t.published_at <= now() and t.withdrawn_at is null and public.guide_may(p_user, t.visibility, t.id, null, null);
$$;

-- What there is to read and hear at the places of a walk, up to 60, found in the same way as by audio_here. "at" is counted from 0.
-- What is exclusive and not theirs is not mentioned at all; what is premium is mentioned as closed.
create or replace function public.guide_here_for(p_user uuid, p_places jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_places) is distinct from 'array' or jsonb_array_length(p_places) > 60 then raise exception 'Invalid places'; end if;
  return (with asked as (
    select (e.n - 1)::integer at, e.v->>'osm' osm, lower(btrim(e.v->>'name')) name,
        case when jsonb_typeof(e.v->'lat') = 'number' then (e.v->>'lat')::double precision end lat, case when jsonb_typeof(e.v->'lon') = 'number' then (e.v->>'lon')::double precision end lon
      from jsonb_array_elements(p_places) with ordinality e(v, n)
  ), near as (
    select a.at, g.id, coalesce(lower(g.name) = a.name, false) same, coalesce(a.osm = g.osm, false) sure,
        111195 * sqrt(power(g.lat - a.lat, 2) + power((g.lon - a.lon) * cos(radians(a.lat)), 2)) away
      from asked a join public.guide_places g on g.osm = a.osm or a.lat between -90 and 90 and g.lat between a.lat - 0.002 and a.lat + 0.002
      where g.published_at <= now() and g.withdrawn_at is null and public.guide_may(p_user, g.visibility, null, null, g.id)
  ), found as (
    select distinct n.at, n.id from near n where n.sure or n.away <= 25 or n.same and n.away <= 150
  ), pieces as (
    select f.at, public.guide_piece(p_user, c.id) piece from found f join public.guide_content c on c.place_id = f.id
  )
  select coalesce(jsonb_agg(p.piece || jsonb_build_object('at', p.at) order by p.at, p.piece->>'title', p.piece->>'id'), '[]'::jsonb)
    from pieces p where p.piece is not null and not ((p.piece->>'locked')::boolean and p.piece->>'visibility' = 'exclusive'));
end;
$$;

-- The same for the app itself: always as the person who asks, or as nobody.
create or replace function public.guide_tours_near(p_city text, p_lat double precision default null, p_lon double precision default null)
returns jsonb language sql stable security definer set search_path = '' as $$ select public.guide_tours_for(auth.uid(), left(p_city, 120), p_lat, p_lon) $$;
create or replace function public.guide_tour(p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$ select public.guide_tour_for(auth.uid(), p_tour) $$;
create or replace function public.guide_here(p_places jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$ select public.guide_here_for(auth.uid(), p_places) $$;

-- A sound that belongs to content that is not for everybody is neither listed nor handed out without the right to it.
create or replace function public.audio_open(p_fragment uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.guide_content c where c.audio_id = p_fragment and not public.guide_may(auth.uid(), c.visibility, null, c.id, null));
$$;
create or replace function public.audio_may_hear(p_file text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.audio_versions v where v.file = p_file and v.published_at <= now() and v.withdrawn_at is null and public.audio_open(v.fragment_id));
$$;
-- As in 20270102100000_audio_fragments.sql, with one condition more: audio_open.
create or replace function public.audio_here(p_places jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_places) is distinct from 'array' or jsonb_array_length(p_places) > 60 then raise exception 'Invalid places'; end if;
  return (with asked as (
    select (e.n - 1)::integer at, e.v->>'osm' osm, lower(btrim(e.v->>'name')) name,
        case when jsonb_typeof(e.v->'lat') = 'number' then (e.v->>'lat')::double precision end lat,
        case when jsonb_typeof(e.v->'lon') = 'number' then (e.v->>'lon')::double precision end lon
      from jsonb_array_elements(p_places) with ordinality e(v, n)
  ), near as (
    select a.at, p.osm, p.name, coalesce(lower(p.name) = a.name, false) same, a.osm is not null sure,
        111195 * sqrt(power(p.lat - a.lat, 2) + power((p.lon - a.lon) * cos(radians(a.lat)), 2)) away
      from asked a join public.places p on p.osm = a.osm
        or a.osm is null and a.lat between -90 and 90 and p.lat between a.lat - 0.002 and a.lat + 0.002
  ), found as (
    select distinct on (n.at) n.at, n.osm, n.name from near n where n.sure or n.away <= 25 or n.same and n.away <= 150 order by n.at, n.same desc, n.away
  ), newest as (
    select distinct on (v.fragment_id) v.* from public.audio_versions v where v.published_at <= now() order by v.fragment_id, v.number desc
  )
  select coalesce(jsonb_agg(jsonb_build_object('at', d.at, 'place', d.name, 'id', f.id, 'version', v.id, 'title', f.title, 'by', c.name, 'lang', f.lang, 'audience', f.audience,
      'topic', f.topic, 'seconds', v.seconds, 'file', v.file) order by d.at, f.title, f.id), '[]'::jsonb)
    from found d join public.audio_fragments f on f.osm = d.osm join newest v on v.fragment_id = f.id and v.withdrawn_at is null and public.audio_open(f.id)
      join public.creator_terms t on t.id = v.terms_id join public.creators c on c.id = t.creator_id);
end;
$$;

revoke execute on function public.guide_content_stays(), public.guide_may(uuid, text, uuid, uuid, uuid), public.guide_piece(uuid, uuid), public.guide_tours_for(uuid, text, double precision, double precision),
  public.guide_tour_for(uuid, uuid), public.guide_here_for(uuid, jsonb), public.audio_open(uuid) from public, anon, authenticated;
revoke execute on function public.audio_here(jsonb), public.audio_may_hear(text) from public, anon;
grant execute on function public.audio_here(jsonb), public.audio_may_hear(text) to authenticated;
-- A guest reads what is for everybody, as with a shared walk.
revoke execute on function public.guide_tours_near(text, double precision, double precision), public.guide_tour(uuid), public.guide_here(jsonb) from public;
grant execute on function public.guide_tours_near(text, double precision, double precision), public.guide_tour(uuid), public.guide_here(jsonb) to anon, authenticated;
-- The functions of the server ask for somebody they have checked.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.guide_tours_for(uuid, text, double precision, double precision), public.guide_tour_for(uuid, uuid), public.guide_here_for(uuid, jsonb) to service_role;
  end if;
end;
$$;
