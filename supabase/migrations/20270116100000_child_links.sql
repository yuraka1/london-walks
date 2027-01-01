-- A child's own phone, without an account: a grown-up of the family makes a link, the child opens it. docs/CHILD_LINKS.md
-- The link shows the coming walks of the family, without notes, tickets, or where the family stays, and takes ideas. Stories come by age.
-- Kept about a child: the name the grown-up typed, an age group, the ideas. No address, no birthday, no place, nothing about the phone.
-- Behind the switch child_links, which is off. After 20270115100000_audio_download.sql. Safe to run again. Way back: rollback/20270116_child_links.sql
begin;
create table if not exists public.child_links (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40 and name = btrim(name)),
  age_group text not null check (age_group in ('under8', '8to12', '13to17')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'), -- the link itself is not kept: who reads the table cannot open it
  made_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '1 year'
);
create index if not exists child_links_family_idx on public.child_links(family_id);
create index if not exists child_links_made_by_idx on public.child_links(made_by);
alter table public.child_links enable row level security;
revoke all on public.child_links from public, anon, authenticated;
grant select (id, family_id, name, age_group, created_at, ends_at) on public.child_links to authenticated;
drop policy if exists child_links_select on public.child_links;
create policy child_links_select on public.child_links for select to authenticated using (public.is_family_member(family_id));

-- An idea is from somebody with an account or from a child with a link, never from both.
alter table public.family_ideas add column if not exists child_id uuid references public.child_links(id) on delete cascade;
alter table public.family_ideas alter column proposed_by drop not null;
create index if not exists family_ideas_child_idx on public.family_ideas(child_id) where child_id is not null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'family_ideas_from_one') then
    alter table public.family_ideas add constraint family_ideas_from_one check (num_nonnulls(proposed_by, child_id) = 1);
  end if;
end;
$$;

-- For whom a story is: from which age. Empty is not decided yet, and then only what is made for children goes to the younger ones.
alter table public.guide_content add column if not exists from_age smallint check (from_age in (0, 8, 13, 16, 18));
alter table public.audio_fragments add column if not exists from_age smallint check (from_age in (0, 8, 13, 16, 18));
create or replace function public.child_may_hear(p_group text, p_audience text, p_from smallint)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_audience in ('children', 'general') and case p_group
    when 'under8' then case when p_from is null then p_audience = 'children' else p_from = 0 end
    when '8to12' then case when p_from is null then p_audience = 'children' else p_from <= 8 end
    when '13to17' then coalesce(p_from, 0) <= 13 else false end, false);
$$;
-- The age may be corrected after something is published; everything else about it stays as it was.
create or replace function public.guide_content_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'Published content is not deleted. Withdraw it'; end if;
  if old.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at
     or (to_jsonb(new) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard' - 'from_age') is distinct from (to_jsonb(old) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard' - 'from_age') then
    raise exception 'Published content is not changed. Make a new one';
  end if;
  if (new.topic, new.heard, new.from_age) is distinct from (old.topic, old.heard, old.from_age) or public.guide_opens(old.visibility, new.visibility) then perform public.guide_word('A change of what is published'); end if;
  return new;
end;
$$;

-- ---- for the grown-ups ----
create or replace function public.child_token()
returns text language sql volatile security definer set search_path = '' as $$ select encode(extensions.gen_random_bytes(16), 'hex') $$;
create or replace function public.child_hash(p_token text)
returns text language sql immutable security definer set search_path = '' as $$ select encode(extensions.digest(p_token, 'sha256'), 'hex') $$;

create or replace function public.add_child(p_family uuid, p_name text, p_age text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_token text := public.child_token(); v_id uuid; v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_family is null or not public.can_manage_family(p_family) then raise exception 'Only a grown-up who runs the family can do this'; end if;
  if not public.feature_on(auth.uid(), 'child_links') then raise exception 'This is switched off for now'; end if;
  if char_length(v_name) not between 1 and 40 then raise exception 'Write a name or nickname of up to 40 letters'; end if;
  if p_age is null or p_age not in ('under8', '8to12', '13to17') then raise exception 'Choose an age'; end if;
  perform 1 from public.families f where f.id = p_family for update; -- two taps at once do not go over the limit
  if (select count(*) from public.child_links c where c.family_id = p_family) >= 10 then raise exception 'There are ten children already'; end if;
  insert into public.child_links(family_id, name, age_group, token_hash, made_by) values (p_family, v_name, p_age, public.child_hash(v_token), auth.uid()) returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token);
end;
$$;
-- A new link for the same child. The one before stops at once, so this is also what to do when a phone is lost.
create or replace function public.new_child_link(p_child uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text := public.child_token();
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.feature_on(auth.uid(), 'child_links') then raise exception 'This is switched off for now'; end if;
  update public.child_links c set token_hash = public.child_hash(v_token), ends_at = now() + interval '1 year', made_by = auth.uid() where c.id = p_child and public.can_manage_family(c.family_id);
  if not found then raise exception 'This child is not in your family'; end if;
  return v_token;
end;
$$;
create or replace function public.set_child_age(p_child uuid, p_age text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_age is null or p_age not in ('under8', '8to12', '13to17') then raise exception 'Choose an age'; end if;
  update public.child_links c set age_group = p_age where c.id = p_child and public.can_manage_family(c.family_id);
  return found;
end;
$$;
-- Works also when the switch is off: what is kept about a child can always be deleted. The ideas go with the child.
create or replace function public.remove_child(p_child uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.child_links c where c.id = p_child and public.can_manage_family(c.family_id);
  return found;
end;
$$;

-- ---- for the phone of the child: whoever has the link, and nothing else is asked ----
create or replace function public.child_of(p_token text)
returns public.child_links language sql stable security definer set search_path = '' as $$
  select c.* from public.child_links c
    where char_length(p_token) = 32 and c.token_hash = public.child_hash(p_token) and c.ends_at > now() and public.feature_on(c.made_by, 'child_links');
$$;
-- Where the family stays and where the car is: the page of the child says so, without a name or an address. Close to baseKind() and HOME_PLACE in the app; in doubt it is hidden.
create or replace function public.child_base(p_name text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_name ~* '^(parking|car)\s*:|\m(car ?park|parking|park (and|&) ride)\M|^(парковка|паркинг|паркінг|автостоянка|стоянка)' then 'car'
    when p_name ~* '^(hotel|home)\s*:|\m(my|our) (house|place)\M|\m(home|hotel|airbnb|aparthotel|hostel|motel|flat|apartments?|guest ?house|premier inn|holiday inn|travelodge)\M|\mb&b\M|\mдом\M|отель|гостиница|готель|хостел|квартира|апартамент' then 'stay' end;
$$;

-- Sound that content names is open only while all of that content is, and for this age; other sound has to be marked as free.
create or replace function public.child_audio_open(p_group text, p_fragment uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.audio_fragments f where f.id = p_fragment and public.child_may_hear(p_group, f.audience, f.from_age)
    and case when exists (select 1 from public.guide_content c where c.audio_id = f.id)
      then (select coalesce(bool_and(c.visibility = 'public' and c.published_at <= now() and c.withdrawn_at is null and public.child_may_hear(p_group, c.audience, c.from_age)), false) from public.guide_content c where c.audio_id = f.id)
      else f.free end);
$$;
-- What there is to read or hear at a place for this age: only what is open for everybody, and only what the one who made the link has switched on.
create or replace function public.child_stories(p_who uuid, p_group text, p_name text, p_lat double precision, p_lon double precision)
returns jsonb language sql stable security definer set search_path = '' as $$
  with may as (select public.feature_on(p_who, 'guide_discovery') read, public.feature_on(p_who, 'audio') hear),
  near as (
    select g.id, null::text osm, lower(g.name) = lower(btrim(p_name)) same, 111195 * sqrt(power(g.lat - p_lat, 2) + power((g.lon - p_lon) * cos(radians(p_lat)), 2)) away
      from public.guide_places g where g.lat between p_lat - 0.002 and p_lat + 0.002 and g.published_at <= now() and g.withdrawn_at is null and g.visibility = 'public'
    union all
    select null, p.osm, lower(p.name) = lower(btrim(p_name)), 111195 * sqrt(power(p.lat - p_lat, 2) + power((p.lon - p_lon) * cos(radians(p_lat)), 2))
      from public.places p where p.lat between p_lat - 0.002 and p_lat + 0.002
  ), here as (select * from near n where n.away <= 25 or n.same and n.away <= 150),
  newest as (select distinct on (v.fragment_id) v.* from public.audio_versions v where v.published_at <= now() order by v.fragment_id, v.number desc),
  found as (
    select c.title, k.name maker, c.lang, c.seconds, c.body, null::text file from here h join public.guide_content c on c.place_id = h.id and c.kind = 'story' join public.creator_terms t on t.id = c.terms_id join public.creators k on k.id = t.creator_id, may
      where may.read and c.visibility = 'public' and c.published_at <= now() and c.withdrawn_at is null and public.child_may_hear(p_group, c.audience, c.from_age)
    union
    select f.title, k.name, f.lang, v.seconds, null, v.file from public.audio_fragments f join newest v on v.fragment_id = f.id and v.withdrawn_at is null join public.creator_terms t on t.id = v.terms_id join public.creators k on k.id = t.creator_id, may
      where may.hear and (f.osm in (select h.osm from here h) or exists (select 1 from here h join public.guide_content c on c.place_id = h.id where c.audio_id = f.id)) and public.child_audio_open(p_group, f.id)
  )
  select coalesce(jsonb_agg(jsonb_build_object('title', x.title, 'by', x.maker, 'lang', x.lang, 'seconds', x.seconds) || case when x.file is null then jsonb_build_object('body', x.body) else jsonb_build_object('file', x.file) end order by x.file is null, x.title), '[]'::jsonb)
    from (select * from found order by title limit 8) x;
$$;

-- The walks that are still to come, and one of them with its places. Notes, tickets, prices, names of others in the family and closed places are not in it.
create or replace function public.open_child_link(p_token text, p_route uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_child public.child_links; v_walks jsonb; v_route public.routes; v_plan jsonb;
begin
  v_child := public.child_of(p_token);
  if v_child.id is null then return null; end if;
  with coming as (
    select r.id, r.title, coalesce(r.city, '') city, r.travel_date, greatest(r.travel_date, (select max(d.travel_date) from public.route_days d where d.route_id = r.id)) last_day, r.updated_at
      from public.routes r where r.family_id = v_child.family_id and r.deleted_at is null and exists (select 1 from public.route_stops s where s.route_id = r.id)
  ), picked as (select * from coming c where c.last_day is null or c.last_day >= current_date - 1 order by c.travel_date nulls last, c.updated_at desc limit 10) -- yesterday too: it is still today somewhere
  select jsonb_agg(jsonb_build_object('id', p.id, 'title', public.guide_link_title(v_child.made_by, p.title, p.city), 'date', coalesce(p.travel_date::text, '')) order by p.travel_date nulls last, p.updated_at desc) into v_walks from picked p;
  select r.* into v_route from public.routes r where r.id = coalesce((select (w ->> 'id')::uuid from jsonb_array_elements(v_walks) w where (w ->> 'id')::uuid = p_route), (v_walks -> 0 ->> 'id')::uuid);
  if v_route.id is not null then
    v_plan := jsonb_build_object('id', v_route.id,
      'days', (select coalesce(jsonb_agg(jsonb_build_object('n', d.n, 'date', coalesce(d.travel_date::text, '')) order by d.n), '[]'::jsonb) from (select row_number() over (order by x.day_number) n, x.travel_date, count(*) over () total from public.route_days x where x.route_id = v_route.id) d where d.total > 1),
      'stops', (select coalesce(jsonb_agg(case when b.base is not null then jsonb_build_object('base', b.base) else jsonb_build_object('name', s.name, 'lat', s.latitude, 'lon', s.longitude, 'kind', s.place_kind, 'stories',
            case when s.latitude is null or s.longitude is null then '[]'::jsonb else public.child_stories(v_child.made_by, v_child.age_group, s.name, s.latitude, s.longitude) end) end
          || jsonb_build_object('time', coalesce(to_char(s.arrival_time, 'HH24:MI'), ''), 'fixed', coalesce(s.time_fixed, false), 'minutes', s.visit_minutes, 'visited', coalesce(s.visited, false), 'skipped', s.skip_status is not distinct from 'skipped',
            'day', coalesce((select d.n from public.route_day_stops l join (select x.id, row_number() over (order by x.day_number) n, count(*) over () total from public.route_days x where x.route_id = v_route.id) d on d.id = l.day_id where l.stop_id = s.id and d.total > 1 limit 1), 0)) order by s.position), '[]'::jsonb)
        from public.route_stops s, lateral (select public.child_base(s.name) base) b where s.route_id = v_route.id and public.guide_stop_open(null, s.guide_place)));
  end if;
  return jsonb_build_object('name', v_child.name, 'age', v_child.age_group, 'walks', coalesce(v_walks, '[]'::jsonb), 'walk', v_plan,
    'ideas', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'used', i.route_id is not null) order by i.created_at desc), '[]'::jsonb) from (select * from public.family_ideas x where x.child_id = v_child.id order by x.created_at desc limit 50) i));
end;
$$;
create or replace function public.add_child_idea(p_token text, p_title text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_child public.child_links; v_title text := regexp_replace(btrim(coalesce(p_title, '')), '\s+', ' ', 'g'); v_id uuid;
begin
  v_child := public.child_of(p_token);
  if v_child.id is null then raise exception 'This link does not work any more. Ask a grown-up for a new one.'; end if;
  if char_length(v_title) not between 1 and 120 then raise exception 'Write your idea in up to 120 letters.'; end if;
  perform 1 from public.child_links c where c.id = v_child.id for update;
  select i.id into v_id from public.family_ideas i where i.child_id = v_child.id and i.route_id is null and lower(i.title) = lower(v_title) limit 1; -- sent twice is one idea
  if v_id is not null then return v_id; end if;
  if (select count(*) from public.family_ideas i where i.child_id = v_child.id and i.route_id is null) >= 30 then raise exception 'That is a lot of ideas! Take one back first.'; end if;
  insert into public.family_ideas(family_id, child_id, title) values (v_child.family_id, v_child.id, v_title) returning id into v_id;
  return v_id;
end;
$$;
create or replace function public.drop_child_idea(p_token text, p_idea uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_child public.child_links;
begin
  v_child := public.child_of(p_token);
  delete from public.family_ideas i where i.id = p_idea and i.child_id = v_child.id and i.route_id is null;
  return found;
end;
$$;

-- The sound of a story. The page sends its link in a header of its own, because the storage asks for nothing else from somebody without an account.
create or replace function public.child_may_fetch(p_file text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare v_child public.child_links;
begin
  v_child := public.child_of(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-child');
  return v_child.id is not null and public.feature_on(v_child.made_by, 'audio')
    and exists (select 1 from public.audio_versions v where v.file = p_file and v.published_at <= now() and v.withdrawn_at is null and public.child_audio_open(v_child.age_group, v.fragment_id));
exception when others then return false;
end;
$$;
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "audio: for a child with a link" on storage.objects;
    create policy "audio: for a child with a link" on storage.objects for select to anon
      using (bucket_id = 'audio' and regexp_replace(coalesce(current_setting('storage.operation', true), ''), '^storage\.', '') in ('object.get_authenticated', 'object.get_authenticated_info') and public.child_may_fetch(name));
  end if;
end;
$$;

-- ---- the switch ----
insert into public.app_settings (key, value, about) values ('child_links', '', 'Links for children without an account. everyone, testers, a list or addresses. Empty: off') on conflict (key) do nothing;
create or replace function public.app_flags()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'legacy_manual_ai', jsonb_build_object('see', f.old, 'on', f.old and 'yes' = any (public.app_words('legacy_manual_ai.on'))),
    'ai_planner', jsonb_build_object('on', public.feature_on(f.me, 'ai_planner')),
    'guide_discovery', jsonb_build_object('on', public.feature_on(f.me, 'guide_discovery')),
    'audio', jsonb_build_object('on', public.feature_on(f.me, 'audio')),
    'places_search', jsonb_build_object('on', public.feature_on(f.me, 'places_search')),
    'together', jsonb_build_object('on', public.feature_on(f.me, 'together')),
    'child_links', jsonb_build_object('on', public.feature_on(f.me, 'child_links')),
    'counting', jsonb_build_object('on', public.feature_on(f.me, 'counting')),
    -- These three belong to the test project (supabase/trial/): where their functions are not there, the switch does nothing.
    'creator_earnings', jsonb_build_object('on', to_regprocedure('public.demo_earnings(uuid)') is not null and public.feature_on(f.me, 'creator_earnings')),
    'name_sign_in', jsonb_build_object('on', to_regprocedure('public.reserve_trial_account(text)') is not null and public.feature_on(f.me, 'name_sign_in')),
    'example_days', jsonb_build_object('on', to_regprocedure('public.planner_cities()') is not null and public.feature_on(f.me, 'example_days')),
    'place', public.place_ticket())
  from (select auth.uid() me, public.feature_on(auth.uid(), 'legacy_manual_ai') old) f;
$$;

revoke all on function public.child_may_hear(text, text, smallint), public.child_token(), public.child_hash(text), public.child_of(text), public.child_base(text), public.child_audio_open(text, uuid),
  public.child_stories(uuid, text, text, double precision, double precision), public.guide_content_stays(), public.child_may_fetch(text) from public, anon, authenticated;
grant execute on function public.child_may_fetch(text) to anon, authenticated; -- only says yes to who sends a link that works
revoke all on function public.add_child(uuid, text, text), public.new_child_link(uuid), public.set_child_age(uuid, text), public.remove_child(uuid) from public, anon;
grant execute on function public.add_child(uuid, text, text), public.new_child_link(uuid), public.set_child_age(uuid, text), public.remove_child(uuid) to authenticated;
revoke all on function public.open_child_link(text, uuid), public.add_child_idea(text, text), public.drop_child_idea(text, uuid) from public;
grant execute on function public.open_child_link(text, uuid), public.add_child_idea(text, text), public.drop_child_idea(text, uuid) to anon, authenticated;
commit;
