-- Guides that everybody reads: one for a place in each language. Made in ChatGPT by the first person who needs it.
-- Only the text about the place is kept: not who made it, not for whom, not the day of a visit.
alter table public.places add column if not exists added integer not null default 0 check (added >= 0);
alter table public.places add column if not exists used date; -- only the month

create table if not exists public.place_guides (
  osm text not null references public.places(osm) on delete cascade,
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  guide jsonb not null check (jsonb_typeof(guide) = 'object' and octet_length(guide::text) <= 60000),
  made date not null default current_date,
  other jsonb check (other is null or octet_length(other::text) <= 60000), -- a very different new answer waits here for a second one like it
  doubts integer not null default 0 check (doubts >= 0),
  primary key (osm, lang)
);
alter table public.place_guides enable row level security;
revoke all on public.place_guides from public, anon, authenticated;

-- Keeps only what a guide is made of; anything else in the answer is dropped here. Null when nothing is left.
create or replace function public.plain_guide(p_guide jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  with room as (
    select r.n, left(coalesce(r.v->>'room', ''), 120) room, left(coalesce(r.v->>'floor', ''), 60) floor,
      (select jsonb_agg(jsonb_build_object('name', left(i.v->>'name', 160), 'number', left(coalesce(i.v->>'number', ''), 60), 'why', left(coalesce(i.v->>'why', ''), 500),
          'kids', left(coalesce(i.v->>'kids', ''), 300), 'source', case when i.v->>'source' ~ '^https://[^[:space:]"<>]+$' and char_length(i.v->>'source') <= 600 then i.v->>'source' else '' end) order by i.n)
        from jsonb_array_elements(case when jsonb_typeof(r.v->'items') = 'array' then r.v->'items' else '[]' end) with ordinality i(v, n)
        where i.n <= 12 and btrim(coalesce(i.v->>'name', '')) <> '') items
    from jsonb_array_elements(case when jsonb_typeof(p_guide->'rooms') = 'array' then p_guide->'rooms' else '[]' end) with ordinality r(v, n) where r.n <= 20
  ), line as (
    select l.n, left(coalesce(l.v->>'what', ''), 60) what, left(l.v->>'text', 400) words, case when l.v->>'source' ~ '^https://[^[:space:]"<>]+$' and char_length(l.v->>'source') <= 600 then l.v->>'source' else '' end source
    from jsonb_array_elements(case when jsonb_typeof(p_guide->'practical') = 'array' then p_guide->'practical' else '[]' end) with ordinality l(v, n)
    where l.n <= 8 and btrim(coalesce(l.v->>'text', '')) <> ''
  )
  select jsonb_build_object('place', left(coalesce(p_guide->>'place', ''), 160), 'rooms', x.rooms,
      'practical', (select coalesce(jsonb_agg(jsonb_build_object('what', what, 'text', words, 'source', source) order by n), '[]'::jsonb) from line))
    from (select jsonb_agg(jsonb_build_object('room', room, 'floor', floor, 'items', items) order by n) rooms from room where items is not null) x
    where x.rooms is not null;
$$;

-- Two guides are alike when at least a fifth of the shorter list is in both: by the name of the thing or by its page.
create or replace function public.guides_alike(a jsonb, b jsonb)
returns boolean language sql immutable set search_path = '' as $$
  with x as (select distinct lower(btrim(i->>'name')) name, nullif(i->>'source', '') source from jsonb_array_elements(a->'rooms') r, jsonb_array_elements(r->'items') i),
       y as (select distinct lower(btrim(i->>'name')) name, nullif(i->>'source', '') source from jsonb_array_elements(b->'rooms') r, jsonb_array_elements(r->'items') i)
  select (select count(*) from x where exists (select 1 from y where y.name = x.name or y.source = x.source)) * 5
    >= least((select count(*) from x), (select count(*) from y));
$$;

-- Time to look again: a week for a place that is often added, a month for the others. A place nobody has added for half a year is left alone.
create or replace function public.guide_due(p_made date, p_doubts integer, p_added integer, p_used date)
returns boolean language sql stable set search_path = '' as $$
  select p_doubts > 0 or (coalesce(p_used, p_made) > current_date - 183 and p_made <= current_date - case when p_added >= 10 then 7 else 30 end);
$$;

-- Counts how often places are added. Whose walk it was is not written down.
create or replace function public.count_places(p_osm jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v_done integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_osm) is distinct from 'array' or jsonb_array_length(p_osm) > 60 then raise exception 'Invalid places'; end if;
  update public.places set added = added + 1, used = date_trunc('month', current_date)::date where osm in (select jsonb_array_elements_text(p_osm));
  get diagnostics v_done = row_count;
  return v_done;
end;
$$;

-- One guide for each place: in the language asked for, or else in English, or else the newest one.
-- A guide that several readers called wrong is not shown.
create or replace function public.place_guides_for(p_osm jsonb, p_lang text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_osm) is distinct from 'array' or jsonb_array_length(p_osm) > 25 then raise exception 'Invalid places'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('osm', osm, 'lang', lang, 'guide', guide, 'made', made, 'due', due)), '[]'::jsonb) from (
    select distinct on (g.osm) g.osm, g.lang, g.guide, g.made, public.guide_due(g.made, g.doubts, p.added, p.used) due
      from public.place_guides g join public.places p on p.osm = g.osm
      where g.osm in (select jsonb_array_elements_text(p_osm)) and g.doubts < 3
      order by g.osm, g.lang = p_lang desc, g.lang = 'en' desc, g.made desc) one);
end;
$$;

-- What came of it: new, updated, fresh (the present one is not old yet), waiting (very different: it needs a second answer like it), no links, unknown place.
create or replace function public.share_place_guide(p_osm text, p_lang text, p_guide jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare v_new jsonb := public.plain_guide(p_guide); v_old public.place_guides; v_place public.places;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_lang is null or p_lang !~ '^[a-z]{2,3}$' then raise exception 'Invalid language'; end if;
  if v_new is null or octet_length(v_new::text) > 60000 then raise exception 'Invalid guide'; end if;
  select * into v_place from public.places where osm = p_osm;
  if not found then return 'unknown place'; end if;
  if not jsonb_path_exists(v_new, '$.rooms[*].items[*] ? (@.source != "")') then return 'no links'; end if;
  insert into public.place_guides (osm, lang, guide) values (p_osm, p_lang, v_new) on conflict (osm, lang) do nothing;
  if found then return 'new'; end if;
  select * into v_old from public.place_guides where osm = p_osm and lang = p_lang for update;
  if not public.guide_due(v_old.made, v_old.doubts, v_place.added, v_place.used) then return 'fresh'; end if;
  if v_old.doubts >= 3 or public.guides_alike(v_old.guide, v_new) or v_old.other is not null and v_old.other <> v_new and public.guides_alike(v_old.other, v_new) then
    update public.place_guides set guide = v_new, made = current_date, other = null, doubts = 0 where osm = p_osm and lang = p_lang;
    return 'updated';
  end if;
  update public.place_guides set other = v_new where osm = p_osm and lang = p_lang;
  return 'waiting';
end;
$$;

-- "Something is wrong here": the guide is offered for a new look, and after three such words it is not shown.
create or replace function public.doubt_place_guide(p_osm text, p_lang text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.place_guides set doubts = doubts + 1 where osm = p_osm and lang = p_lang and doubts < 3;
  return found;
end;
$$;

revoke execute on function public.plain_guide(jsonb), public.guides_alike(jsonb, jsonb), public.guide_due(date, integer, integer, date) from public, anon, authenticated;
revoke execute on function public.count_places(jsonb), public.place_guides_for(jsonb, text), public.share_place_guide(text, text, jsonb), public.doubt_place_guide(text, text) from public, anon;
grant execute on function public.count_places(jsonb), public.place_guides_for(jsonb, text), public.share_place_guide(text, text, jsonb), public.doubt_place_guide(text, text) to authenticated;
