-- People find guides, and guides show people places. Built on what is there: docs/GUIDE_DISCOVERY.md
--   creators               gets the public side of a guide: a few words, languages, towns. Without published_at there is no profile
--   guide_tours            gets a kind: a tour, a suggested route, a series to hear in order, or a list. All of them have the same parts
--   guide_tour_parts       a part of a series or a list may also be a tour, or a recommendation
--   guide_recommendations  new: this guide says about this place, in their own words, why to go. It is not content and not a tour
-- There is no money here, no star and no badge. Content is put in by the owner of the project; the app only reads.
-- Safe to run again. Way back: supabase/rollback/20270106_guide_profiles.sql

create or replace function public.guide_words(p_list text[], p_most integer)
returns boolean language sql immutable set search_path = '' as $$
  select cardinality(p_list) <= p_most and not exists (select 1 from unnest(p_list) w where w is null or char_length(w) not between 1 and 60 or w <> btrim(w));
$$;
alter table public.creators add column if not exists about text not null default '' check (char_length(about) <= 600);
alter table public.creators add column if not exists good_at text[] not null default '{}' check (public.guide_words(good_at, 8));
alter table public.creators add column if not exists regions text[] not null default '{}' check (public.guide_words(regions, 12));
alter table public.creators add column if not exists langs text[] not null default '{}' check (public.guide_words(langs, 12));
alter table public.creators add column if not exists published_at timestamptz;

alter table public.guide_tours add column if not exists kind text not null default 'tour' check (kind in ('tour', 'route', 'series', 'list'));

-- The place is one that is there already: of the list everybody has, or of a guide. A second guide who likes it points at the same one.
create unique index if not exists creator_terms_own_idx on public.creator_terms(id, creator_id);
create table if not exists public.guide_recommendations (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators(id) on delete restrict,
  terms_id uuid not null,
  osm text references public.places(osm) on delete restrict,
  place_id uuid references public.guide_places(id) on delete restrict,
  city text not null check (char_length(city) between 1 and 100 and city = btrim(city)),
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  title text not null check (char_length(title) between 1 and 80 and title = btrim(title)),
  why text not null check (char_length(why) between 1 and 600 and why = btrim(why)),   -- in the words of the guide, shown as they are
  visit_minutes integer check (visit_minutes between 5 and 600),
  best text check (char_length(best) between 1 and 80),                                -- time of the day or of the year, in words
  tags text[] not null default '{}' check (public.guide_words(tags, 6)),
  sort integer not null default 0,
  published_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (terms_id, creator_id) references public.creator_terms(id, creator_id) on delete restrict, -- agreed to by the same person
  check (num_nonnulls(osm, place_id) = 1)
);
create unique index if not exists guide_recommendations_once_idx on public.guide_recommendations(creator_id, lang, coalesce(osm, place_id::text)) where withdrawn_at is null;
create index if not exists guide_recommendations_osm_idx on public.guide_recommendations(osm);
create index if not exists guide_recommendations_place_idx on public.guide_recommendations(place_id);
create index if not exists guide_recommendations_terms_idx on public.guide_recommendations(terms_id, creator_id);
create index if not exists guide_recommendations_city_idx on public.guide_recommendations(lower(city));
alter table public.guide_recommendations enable row level security;
revoke all on public.guide_recommendations from public, anon, authenticated;

-- Nobody puts other words into the mouth of a guide: what is published is withdrawn, not rewritten.
create or replace function public.guide_recommendation_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'A published recommendation is not deleted. Withdraw it'; end if;
  if old.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at
     or (to_jsonb(new) - 'withdrawn_at' - 'sort' - 'tags') is distinct from (to_jsonb(old) - 'withdrawn_at' - 'sort' - 'tags') then
    raise exception 'A published recommendation is not changed. Make a new one';
  end if;
  return new;
end;
$$;
drop trigger if exists guide_recommendation_stays on public.guide_recommendations;
create trigger guide_recommendation_stays before update or delete on public.guide_recommendations for each row execute function public.guide_recommendation_stays();

-- One part is one thing: a place (with or without content), a tour, or a recommendation. The last two only where nobody plans a day with it.
alter table public.guide_tour_parts alter column place_id drop not null;
alter table public.guide_tour_parts add column if not exists inner_tour uuid references public.guide_tours(id) on delete restrict;
alter table public.guide_tour_parts add column if not exists rec_id uuid references public.guide_recommendations(id) on delete restrict;
create index if not exists guide_tour_parts_inner_idx on public.guide_tour_parts(inner_tour);
create index if not exists guide_tour_parts_rec_idx on public.guide_tour_parts(rec_id);
alter table public.guide_tour_parts drop constraint if exists guide_tour_parts_one_thing;
alter table public.guide_tour_parts add constraint guide_tour_parts_one_thing check (num_nonnulls(place_id, inner_tour, rec_id) = 1 and (content_id is null or place_id is not null));
create or replace function public.guide_part_fits()
returns trigger language plpgsql set search_path = '' as $$
begin
  if num_nonnulls(new.inner_tour, new.rec_id) = 0 then return new; end if;
  if not exists (select 1 from public.guide_tours t where t.id = new.tour_id and t.kind in ('series', 'list')) then raise exception 'Only a series or a list can hold a tour or a recommendation'; end if;
  if new.inner_tour is not null and not exists (select 1 from public.guide_tours t where t.id = new.inner_tour and t.kind in ('tour', 'route')) then raise exception 'A list does not hold another list'; end if;
  return new;
end;
$$;
drop trigger if exists guide_part_fits on public.guide_tour_parts;
create trigger guide_part_fits before insert or update on public.guide_tour_parts for each row execute function public.guide_part_fits();

-- The number of a guide goes out only when there is a profile to open.
create or replace function public.guide_open_profile(p_creator uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select c.id from public.creators c where c.id = p_creator and c.published_at <= now();
$$;

-- As in 20270105100000_guide_content.sql, and byId: whose profile to open.
create or replace function public.guide_piece(p_user uuid, p_content uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'kind', c.kind, 'title', case when m.may or c.visibility = 'premium' then c.title else '' end, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'lang', c.lang, 'audience', c.audience, 'topic', c.topic, 'heard', c.heard,
      'seconds', case when c.kind = 'audio' then v.seconds else c.seconds end, 'visibility', c.visibility, 'locked', not m.may)
    || case when m.may and c.kind = 'story' then jsonb_build_object('body', c.body) else '{}'::jsonb end
    || case when m.may and c.kind = 'audio' then jsonb_build_object('audio', c.audio_id, 'version', v.id, 'file', v.file) else '{}'::jsonb end
  from public.guide_content c join public.creator_terms t on t.id = c.terms_id join public.creators k on k.id = t.creator_id
    left join lateral (select x.* from public.audio_versions x where x.fragment_id = c.audio_id and x.published_at <= now() order by x.number desc limit 1) v on true,
    lateral (select public.guide_may(p_user, c.visibility, null, c.id, null) may) m
  where c.id = p_content and c.published_at <= now() and c.withdrawn_at is null and (c.kind = 'story' or v.id is not null and v.withdrawn_at is null);
$$;

-- One recommendation with its place. Nothing when it, the profile or the place is not open for this person.
create or replace function public.guide_rec(p_user uuid, p_rec uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', r.id, 'title', r.title, 'why', r.why, 'by', c.name, 'byId', c.id, 'lang', r.lang, 'visit', coalesce(r.visit_minutes, g.visit_minutes), 'best', r.best, 'tags', r.tags, 'city', r.city,
      'place', jsonb_build_object('id', g.id, 'osm', coalesce(r.osm, g.osm), 'name', coalesce(g.name, p.name), 'address', coalesce(nullif(g.address, ''), g.name, p.name), 'lat', coalesce(g.lat, p.lat), 'lon', coalesce(g.lon, p.lon),
        'kind', g.kind, 'type', p.type, 'indoors', g.indoors, 'about', nullif(g.about, ''), 'hours', g.hours)))
    from public.guide_recommendations r join public.creators c on c.id = r.creator_id left join public.guide_places g on g.id = r.place_id left join public.places p on p.osm = r.osm
    where r.id = p_rec and r.published_at <= now() and r.withdrawn_at is null and c.published_at <= now()
      and (r.osm is not null or g.published_at <= now() and g.withdrawn_at is null and public.guide_may(p_user, g.visibility, null, null, g.id));
$$;

-- A tour, route, series or list on one line, for every list in which it stands. Exclusive and not theirs: nothing. "with": who else made something in it.
create or replace function public.guide_card(p_user uuid, p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'about', t.about, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'city', t.city, 'lang', t.lang, 'visibility', t.visibility, 'locked', not m.may,
      'places', (select count(distinct p.place_id) from public.guide_tour_parts p where p.tour_id = t.id) , 'items', (select count(*) from public.guide_tour_parts p where p.tour_id = t.id),
      'visitMinutes', (select coalesce(sum(x.visit), 0) from (select distinct on (q.place_id) coalesce(q.visit_minutes, h.visit_minutes) visit from public.guide_tour_parts q join public.guide_places h on h.id = q.place_id where q.tour_id = t.id order by q.place_id, q.visit_minutes nulls last) x),
      'contentSeconds', (select coalesce(sum(c.seconds), 0) from public.guide_content c where c.withdrawn_at is null and c.published_at <= now() and c.id in (select q.content_id from public.guide_tour_parts q where q.tour_id = t.id)),
      'with', (select coalesce(jsonb_agg(distinct o.name order by o.name), '[]'::jsonb) from public.guide_tour_parts q
        left join public.guide_content c on c.id = q.content_id left join public.guide_recommendations r on r.id = q.rec_id left join public.guide_tours i on i.id = q.inner_tour
        join public.creator_terms e2 on e2.id = coalesce(c.terms_id, r.terms_id, i.terms_id) join public.creators o on o.id = e2.creator_id where q.tour_id = t.id and o.id <> k.id))
    from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id, lateral (select public.guide_may(p_user, t.visibility, t.id, null, null) may) m
    where t.id = p_tour and t.published_at <= now() and t.withdrawn_at is null and (m.may or t.visibility = 'premium') and exists (select 1 from public.guide_tour_parts p where p.tour_id = t.id);
$$;
create or replace function public.guide_works_near(p_user uuid, p_kinds text[], p_city text, p_lat double precision, p_lon double precision)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.card order by (x.card->>'locked')::boolean, x.card->>'title', x.card->>'id'), '[]'::jsonb) from (
    select public.guide_card(p_user, t.id) card from public.guide_tours t
      left join lateral (select avg(g.lat) lat, avg(g.lon) lon from public.guide_tour_parts p join public.guide_places g on g.id = p.place_id where p.tour_id = t.id) u on true
      where t.kind = any(p_kinds) and t.published_at <= now() and t.withdrawn_at is null and (char_length(btrim(p_city)) >= 2 and strpos(lower(p_city), lower(t.city)) > 0
        or p_lat is not null and p_lon is not null and abs(u.lat - p_lat) < 0.3 and abs(u.lon - p_lon) * cos(radians(p_lat)) < 0.3)) x
    where x.card is not null;
$$;
-- What a day can be planned with.
create or replace function public.guide_tours_for(p_user uuid, p_city text, p_lat double precision, p_lon double precision)
returns jsonb language sql stable security definer set search_path = '' as $$ select public.guide_works_near(p_user, array['tour', 'route'], p_city, p_lat, p_lon) $$;

-- As before, with the kind, the tours and the recommendations in it.
create or replace function public.guide_tour_for(p_user uuid, p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'about', t.about, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'city', t.city, 'lang', t.lang, 'visibility', t.visibility, 'parts', (
      select coalesce(jsonb_agg(jsonb_build_object('n', p.n, 'needed', p.needed, 'visit', coalesce(p.visit_minutes, g.visit_minutes), 'place',
          case when g.published_at <= now() and g.withdrawn_at is null and public.guide_may(p_user, g.visibility, null, null, g.id) then
            jsonb_build_object('id', g.id, 'name', g.name, 'address', g.address, 'lat', g.lat, 'lon', g.lon, 'kind', g.kind, 'indoors', g.indoors, 'about', g.about, 'hours', g.hours, 'osm', g.osm) end,
          'content', public.guide_piece(p_user, p.content_id))
          || case when p.inner_tour is not null then jsonb_build_object('tour', public.guide_card(p_user, p.inner_tour)) when p.rec_id is not null then jsonb_build_object('recommendation', public.guide_rec(p_user, p.rec_id)) else '{}'::jsonb end
        order by p.n), '[]'::jsonb)
      from public.guide_tour_parts p left join public.guide_places g on g.id = p.place_id where p.tour_id = t.id))
  from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id
  where t.id = p_tour and t.published_at <= now() and t.withdrawn_at is null and public.guide_may(p_user, t.visibility, t.id, null, null);
$$;

-- Everything a guide shows, for the one who asks. Numbers are counted from what is in the answer; nothing is known about how often something was heard.
create or replace function public.guide_profile(p_creator uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() id), k as (select c.* from public.creators c where c.id = p_creator and c.published_at <= now()),
  works as (select t.kind, t.title, t.id, public.guide_card(me.id, t.id) card from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_tours t on t.terms_id = e.id),
  others as (select distinct t.id, t.title, public.guide_card(me.id, t.id) card from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_tour_parts p on
        p.content_id in (select c.id from public.guide_content c where c.terms_id = e.id) or p.rec_id in (select r.id from public.guide_recommendations r where r.terms_id = e.id) or p.inner_tour in (select i.id from public.guide_tours i where i.terms_id = e.id)
      join public.guide_tours t on t.id = p.tour_id join public.creator_terms o on o.id = t.terms_id where o.creator_id <> k.id),
  stories as (select c.id, c.topic, g.name place, public.guide_piece(me.id, c.id) - 'body' - 'file' - 'version' - 'by' - 'byId' piece, public.guide_may(me.id, g.visibility, null, null, g.id) may_place,
        (select coalesce(jsonb_agg(distinct w.card->>'title'), '[]'::jsonb) from public.guide_tour_parts p, lateral (select public.guide_card(me.id, p.tour_id) card) w where p.content_id = c.id and w.card is not null) held
      from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_content c on c.terms_id = e.id join public.guide_places g on g.id = c.place_id),
  told as (select s.* from stories s where s.piece is not null and not ((s.piece->>'locked')::boolean and s.piece->>'visibility' = 'exclusive')),
  recs as (select r.sort, r.title, r.id, public.guide_rec(me.id, r.id) rec from me, k join public.guide_recommendations r on r.creator_id = k.id)
  select jsonb_build_object('id', k.id, 'name', k.name, 'about', k.about, 'goodAt', k.good_at, 'regions', k.regions, 'langs', k.langs,
      'topics', (select coalesce(jsonb_agg(distinct s.topic), '[]'::jsonb) from told s),
      'works', (select coalesce(jsonb_agg(w.card order by array_position(array['tour', 'route', 'series', 'list'], w.kind), w.title, w.id), '[]'::jsonb) from works w where w.card is not null),
      'others', (select coalesce(jsonb_agg(o.card order by o.title, o.id), '[]'::jsonb) from others o where o.card is not null),
      'stories', (select coalesce(jsonb_agg(s.piece || jsonb_build_object('place', case when s.may_place then s.place end, 'within', s.held) order by s.place, s.piece->>'title', s.id), '[]'::jsonb) from told s),
      'recommendations', (select coalesce(jsonb_agg(r.rec order by r.sort, r.title, r.id), '[]'::jsonb) from recs r where r.rec is not null))
    from k;
$$;

-- One story, opened from a profile or a series: with its place, and nothing at all when it is not open for them.
create or replace function public.guide_story(p_content uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select x.piece || jsonb_build_object('place', case when g.published_at <= now() and g.withdrawn_at is null and public.guide_may(auth.uid(), g.visibility, null, null, g.id) then
        jsonb_build_object('id', g.id, 'osm', g.osm, 'name', g.name, 'address', g.address, 'lat', g.lat, 'lon', g.lon, 'kind', g.kind, 'indoors', g.indoors, 'about', g.about, 'hours', g.hours, 'visit', g.visit_minutes, 'city', g.city) end)
    from public.guide_content c join public.guide_places g on g.id = c.place_id, lateral (select public.guide_piece(auth.uid(), c.id) piece) x
    where c.id = p_content and x.piece is not null and not (x.piece->>'locked')::boolean;
$$;

-- What there is for a town, before anything is planned: guides, their series and lists, and places they recommend. The order is a plain rule:
-- who speaks the language of the person first, then who has more to show here, then the name. Nobody can pay for a better place, and nothing is known about the person.
create or replace function public.guide_area(p_city text, p_lang text default 'en', p_lat double precision default null, p_lon double precision default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with a as (select left(btrim(p_city), 120) city, char_length(btrim(p_city)) >= 2 named, p_lat is not null and p_lon is not null near),
  recs as (select r.creator_id, r.sort, r.title, r.id, x.rec from a, public.guide_recommendations r, lateral (select public.guide_rec(auth.uid(), r.id) rec) x
      where x.rec is not null and (a.named and strpos(lower(a.city), lower(r.city)) > 0
        or a.near and abs((x.rec->'place'->>'lat')::double precision - p_lat) < 0.3 and abs((x.rec->'place'->>'lon')::double precision - p_lon) * cos(radians(p_lat)) < 0.3)),
  works as (select w.v card from a, jsonb_array_elements(public.guide_works_near(auth.uid(), array['tour', 'route', 'series', 'list'], a.city, p_lat, p_lon)) w(v)),
  people as (select c.id, c.name, c.about, c.langs, c.regions,
        (select count(*) from works w where w.card->>'byId' = c.id::text and not (w.card->>'locked')::boolean) works, (select count(*) from recs r where r.creator_id = c.id) places
      from public.creators c where c.published_at <= now())
  select jsonb_build_object(
    'guides', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'about', p.about, 'langs', p.langs, 'works', p.works, 'places', p.places) order by (p_lang = any(p.langs)) desc, p.works + p.places desc, p.name, p.id), '[]'::jsonb) from people p where p.works + p.places > 0),
    'works', (select coalesce(jsonb_agg(w.card order by (w.card->>'locked')::boolean, w.card->>'title', w.card->>'id'), '[]'::jsonb) from works w where w.card->>'kind' in ('series', 'list')),
    'recommendations', (select coalesce(jsonb_agg(r.rec order by (r.rec->>'lang' = p_lang) desc, r.sort, r.title, r.id), '[]'::jsonb) from recs r));
$$;

-- What guides recommend at the places of a walk ("here") and up to 1.5 km around them. "at" is the nearest one, counted from 0. The places are not kept.
create or replace function public.guide_recommended(p_places jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_places) is distinct from 'array' or jsonb_array_length(p_places) > 60 then raise exception 'Invalid places'; end if;
  return (with asked as (
    select (e.n - 1)::integer at, e.v->>'osm' osm, lower(btrim(e.v->>'name')) name,
        case when jsonb_typeof(e.v->'lat') = 'number' then (e.v->>'lat')::double precision end lat, case when jsonb_typeof(e.v->'lon') = 'number' then (e.v->>'lon')::double precision end lon
      from jsonb_array_elements(p_places) with ordinality e(v, n)
  ), all_recs as (
    select r.id, coalesce(r.osm, g.osm) osm, lower(coalesce(g.name, p.name)) name, coalesce(g.lat, p.lat) lat, coalesce(g.lon, p.lon) lon
      from public.guide_recommendations r left join public.guide_places g on g.id = r.place_id left join public.places p on p.osm = r.osm where r.published_at <= now() and r.withdrawn_at is null
  ), pairs as (
    select a.at, r.id, coalesce(a.osm = r.osm, false) sure, coalesce(a.name = r.name, false) same, 111195 * sqrt(power(r.lat - a.lat, 2) + power((r.lon - a.lon) * cos(radians(a.lat)), 2)) away
      from asked a join all_recs r on a.osm = r.osm or a.lat between -90 and 90 and r.lat between a.lat - 0.0135 and a.lat + 0.0135
  ), best as (
    select distinct on (p.id) p.*, p.sure or p.away <= 25 or p.same and p.away <= 150 here from pairs p where p.sure or p.away <= 1500
      order by p.id, (p.sure or p.away <= 25 or p.same and p.away <= 150) desc, p.sure desc, p.away, p.at
  ), told as (select b.at, b.here, coalesce(round(b.away)::integer, 0) metres, public.guide_rec(auth.uid(), b.id) rec from best b)
  select coalesce(jsonb_agg(t.rec || jsonb_build_object('at', t.at, 'here', t.here, 'metres', t.metres) order by t.here desc, t.metres, t.rec->>'by', t.rec->>'id'), '[]'::jsonb) from (select * from told where rec is not null order by here desc, metres limit 60) t);
end;
$$;

revoke execute on function public.guide_recommendation_stays(), public.guide_part_fits(), public.guide_open_profile(uuid), public.guide_piece(uuid, uuid), public.guide_rec(uuid, uuid), public.guide_card(uuid, uuid), public.guide_words(text[], integer),
  public.guide_works_near(uuid, text[], text, double precision, double precision), public.guide_tours_for(uuid, text, double precision, double precision), public.guide_tour_for(uuid, uuid) from public, anon, authenticated;
-- A guest reads what is for everybody.
revoke execute on function public.guide_profile(uuid), public.guide_story(uuid), public.guide_area(text, text, double precision, double precision), public.guide_recommended(jsonb) from public;
grant execute on function public.guide_profile(uuid), public.guide_story(uuid), public.guide_area(text, text, double precision, double precision), public.guide_recommended(jsonb) to anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.guide_tours_for(uuid, text, double precision, double precision), public.guide_tour_for(uuid, uuid) to service_role;
  end if;
end;
$$;
