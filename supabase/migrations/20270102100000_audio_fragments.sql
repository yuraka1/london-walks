-- Audio for places, step 1 of docs/AUDIO_AND_CREDITS.md: who made it, under which terms, the fragments of a place and their versions.
-- Everything here is free to hear. There is no price, no wallet and no charge, and nothing is written down about who listens.
-- Content is put in by hand by the owner of the project; the app only reads. Safe to run again.
-- Way back: supabase/rollback/20270102_audio.sql.
create table if not exists public.creators (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80 and name = btrim(name)), -- the name listeners see
  created_at timestamptz not null default now()
);

-- What a creator has agreed to, and when. New terms are a new row, so an old version keeps the terms it was published under.
create table if not exists public.creator_terms (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators(id) on delete restrict,
  terms text not null check (char_length(terms) between 1 and 80),          -- which text, for example "Creator terms 1"
  terms_sha256 text not null check (terms_sha256 ~ '^[0-9a-f]{64}$'),        -- and exactly which words
  licence text not null check (char_length(licence) between 1 and 2000),     -- what Any Walks may do with the content
  accepted_at timestamptz not null
);
create index if not exists creator_terms_creator_idx on public.creator_terms(creator_id);

-- One thing to hear at one place. Many for a place, by many creators. This number stays the same for every new version and in every copy of a walk.
create table if not exists public.audio_fragments (
  id uuid primary key default gen_random_uuid(),
  osm text not null references public.places(osm) on delete restrict,
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  audience text not null check (audience in ('children', 'adults', 'general')),
  topic text not null check (char_length(topic) between 1 and 40 and topic = btrim(topic)),
  title text not null check (char_length(title) between 1 and 120 and title = btrim(title)),
  created_at timestamptz not null default now()
);
create index if not exists audio_fragments_osm_idx on public.audio_fragments(osm);

-- The sound itself. The creator is the one of the terms, so a version can never name a creator who has not agreed to anything.
create table if not exists public.audio_versions (
  id uuid primary key default gen_random_uuid(),
  fragment_id uuid not null references public.audio_fragments(id) on delete restrict,
  number integer not null check (number >= 1),
  terms_id uuid not null references public.creator_terms(id) on delete restrict,
  seconds integer not null check (seconds between 5 and 1800),
  file text not null unique check (file ~ '^[0-9a-f-]{36}/[0-9]{1,4}\.(mp3|m4a)$'), -- in the bucket "audio": number of the fragment / number of the version
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  published_at timestamptz,
  withdrawn_at timestamptz,
  withdrawn_why text check (char_length(withdrawn_why) <= 200),
  unique (fragment_id, number),
  check (split_part(file, '/', 1) = fragment_id::text),
  check (withdrawn_at is null or published_at is not null)
);
create index if not exists audio_versions_terms_idx on public.audio_versions(terms_id);

alter table public.creators enable row level security;
alter table public.creator_terms enable row level security;
alter table public.audio_fragments enable row level security;
alter table public.audio_versions enable row level security;
revoke all on public.creators, public.creator_terms, public.audio_fragments, public.audio_versions from public, anon, authenticated;

-- Accepted terms are never changed, also not by hand.
create or replace function public.creator_terms_stay()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Accepted terms are never changed. New terms are a new row';
end;
$$;
drop trigger if exists creator_terms_stay on public.creator_terms;
create trigger creator_terms_stay before update on public.creator_terms for each row execute function public.creator_terms_stay();

-- A published version is never changed or deleted. It can be withdrawn, once.
create or replace function public.audio_version_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'A published version is not deleted. Withdraw it'; end if;
  if old.withdrawn_at is not null or (to_jsonb(new) - 'withdrawn_at' - 'withdrawn_why') is distinct from (to_jsonb(old) - 'withdrawn_at' - 'withdrawn_why') then
    raise exception 'A published version is not changed. Make a new one';
  end if;
  return new;
end;
$$;
drop trigger if exists audio_version_stays on public.audio_versions;
create trigger audio_version_stays before update or delete on public.audio_versions for each row execute function public.audio_version_stays();

-- The same for what a fragment is: once something of it is published, its place, language and audience stay. Title and topic may be corrected.
create or replace function public.audio_fragment_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.id, new.osm, new.lang, new.audience) is distinct from (old.id, old.osm, old.lang, old.audience)
     and exists (select 1 from public.audio_versions v where v.fragment_id = old.id and v.published_at is not null) then
    raise exception 'This fragment is published. Something else to hear is a new fragment';
  end if;
  return new;
end;
$$;
drop trigger if exists audio_fragment_stays on public.audio_fragments;
create trigger audio_fragment_stays before update on public.audio_fragments for each row execute function public.audio_fragment_stays();

-- What there is to hear at the places of a walk: up to 60 of them, each {osm} or {lat, lon, name}. "at" says for which one, counted from 0.
-- A phone does not always know the number of a place, the one of a child never does. Then it is the known place with the same name within
-- 150 metres, or else the nearest within 25 metres; "place" says which one was meant. The places are not kept. Only the newest version, and nothing when that one is withdrawn.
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
    from found d join public.audio_fragments f on f.osm = d.osm join newest v on v.fragment_id = f.id and v.withdrawn_at is null
      join public.creator_terms t on t.id = v.terms_id join public.creators c on c.id = t.creator_id);
end;
$$;

-- Asked by the storage before it hands out a file: only what is published and not withdrawn. Before anything has a price, this has to ask for the charge too.
create or replace function public.audio_may_hear(p_file text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.audio_versions v where v.file = p_file and v.published_at <= now() and v.withdrawn_at is null);
$$;

revoke execute on function public.creator_terms_stay(), public.audio_version_stays(), public.audio_fragment_stays() from public, anon, authenticated;
revoke execute on function public.audio_here(jsonb), public.audio_may_hear(text) from public, anon;
grant execute on function public.audio_here(jsonb), public.audio_may_hear(text) to authenticated;

-- The files: a private bucket, only sound, 20 MB at most. Nobody can put anything in from the app. Where there is no storage (the tests), nothing happens.
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('audio', 'audio', false, 20971520, array['audio/mpeg', 'audio/mp4'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  drop policy if exists "audio: published only" on storage.objects;
  create policy "audio: published only" on storage.objects for select to authenticated using (bucket_id = 'audio' and public.audio_may_hear(name));
end;
$$;
