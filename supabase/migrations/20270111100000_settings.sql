-- Who may use what: rows "key: value", which the owner of the project changes in Supabase, Table Editor, table app_settings. No SQL, no new version of the app.
-- docs/FEATURE_FLAGS.md has every key. In short, for a switch like audio:
--   audio             everyone | testers | the name of a list | anna@example.com, ben@example.com     (empty: off)
--   audio.countries   GB, CZ, EU                                                                      (empty: everywhere)
--   list.testers      anna@example.com, ben@example.com
--   region.eu         AT, BE, ...
-- What was set in planner_settings.data moves here; only the limits of the AI stay there. After 20270110100000_experiments.sql. Safe to run again.
begin;
create table if not exists public.app_settings (
  key text primary key check (key = lower(btrim(key)) and length(key) between 1 and 60),
  value text not null default '',
  about text
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;

insert into public.app_settings (key, value, about)
select x.key, coalesce(case when jsonb_typeof(s.data -> x.key -> 'who') = 'string' then nullif(s.data -> x.key ->> 'who', 'nobody') end, x.value), x.about
from (values
  ('ai_planner', '', 'Plans, prices and guides made by our server. everyone, testers, a list or addresses. Empty: off'),
  ('legacy_manual_ai', '', 'The old way: ChatGPT by hand. Only the word admins counts here'),
  ('guide_discovery', '', 'Guides, their tours and stories'),
  ('audio', '', 'Sound at places and in tours'),
  ('creator_earnings', '', 'The demo of earnings, not payable. Works only in the test project'),
  ('counting', '', 'Counting visits. everyone or empty. Countries: counting.countries'),
  ('places_search', 'everyone', 'Places on the way, from Google. It costs money'),
  ('together', 'everyone', 'Inviting into a family, trips with friends'),
  ('name_sign_in', '', 'Signing in with a made-up name. Works only in the test project'),
  ('example_days', '', 'Example days with made-up prices. Works only in the test project')) x(key, value, about)
  left join (select data from public.planner_settings limit 1) s on true
on conflict (key) do nothing;
insert into public.app_settings (key, value, about) values
  ('legacy_manual_ai.on', case when (select s.data -> 'legacy_manual_ai' -> 'on' from public.planner_settings s limit 1) = 'true'::jsonb then 'yes' else '' end, 'yes: the old way is on from the start for who may see it'),
  ('list.testers', '', 'E-mail addresses of the testers, with commas between them'),
  ('region.eu', 'AT, BE, BG, HR, CY, CZ, DK, EE, FI, FR, DE, GR, HU, IE, IT, LV, LT, LU, MT, NL, PL, PT, RO, SK, SI, ES, SE', 'Countries of the region EU, for keys like counting.countries')
on conflict (key) do nothing;
update public.planner_settings set data = data - array['ai_planner', 'legacy_manual_ai', 'guide_discovery', 'audio', 'creator_earnings', 'counting']
  where data ?| array['ai_planner', 'legacy_manual_ai', 'guide_discovery', 'audio', 'creator_earnings', 'counting'];

-- The words of a value, however it is typed: with commas, semicolons, spaces or new lines, in small or big letters.
create or replace function public.app_words(p_key text)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce((select array_remove(regexp_split_to_array(lower(s.value), '[\s,;]+'), '') from public.app_settings s where s.key = lower(p_key)), '{}'::text[]);
$$;
-- Where the phone is connected, as the network in front of Supabase says it. A function of ours asks for somebody else, so it passes on the country
-- it was asked from, and only a function of ours is believed.
create or replace function public.person_country()
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_headers jsonb;
begin
  v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  return lower(v_headers ->> case when current_setting('role', true) = 'service_role' then 'x-person-country' else 'cf-ipcountry' end);
exception when others then return null;
end;
$$;

-- Off is what is empty, not there, or not one of these words. The old way with ChatGPT knows only the closed table app_admins.
create or replace function public.feature_on(p_user uuid, p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v_who text[] := public.app_words(p_name); v_where text[] := public.app_words(p_name || '.countries'); v_country text;
begin
  if v_who = '{}' then return false; end if;
  if v_where <> '{}' then
    v_country := public.person_country();
    -- A word is a region when there is a row for it, else a country.
    if v_country is null or v_country !~ '^[a-z]{2}$' or v_country = 'xx' or not exists (select 1 from unnest(v_where) w(word)
        where v_country = w.word or v_country = any (public.app_words('region.' || w.word))) then return false; end if;
  end if;
  if p_name = 'legacy_manual_ai' then
    if p_user is null or not 'admins' = any (v_who) then return false; end if;
    begin
      return exists (select 1 from public.app_admins a where a.user_id = p_user);
    exception when others then return false;
    end;
  end if;
  if 'everyone' = any (v_who) then return true; end if;
  if p_user is null then return false; end if;
  if 'testers' = any (v_who) then
    begin
      if exists (select 1 from public.app_testers t where t.user_id = p_user) then return true; end if;
    exception when others then null; -- a broken list is an empty one
    end;
  end if;
  -- Only an address that was confirmed counts: anybody can write any other.
  return exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null and u.email ~ '^[^@]+@[^@]+$'
    and (lower(u.email) = any (v_who) or exists (select 1 from unnest(v_who) w(word) where position('@' in w.word) = 0 and lower(u.email) = any (public.app_words('list.' || w.word)))));
end;
$$;

-- What is true for the person who asks, and nothing about others: no address, no list, no country.
create or replace function public.app_flags()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'legacy_manual_ai', jsonb_build_object('see', f.old, 'on', f.old and 'yes' = any (public.app_words('legacy_manual_ai.on'))),
    'ai_planner', jsonb_build_object('on', public.feature_on(f.me, 'ai_planner')),
    'guide_discovery', jsonb_build_object('on', public.feature_on(f.me, 'guide_discovery')),
    'audio', jsonb_build_object('on', public.feature_on(f.me, 'audio')),
    'places_search', jsonb_build_object('on', public.feature_on(f.me, 'places_search')),
    'together', jsonb_build_object('on', public.feature_on(f.me, 'together')),
    -- These three belong to the test project (supabase/trial/): where their functions are not there, the switch does nothing.
    'creator_earnings', jsonb_build_object('on', to_regprocedure('public.demo_earnings(uuid)') is not null and public.feature_on(f.me, 'creator_earnings')),
    'name_sign_in', jsonb_build_object('on', to_regprocedure('public.reserve_trial_account(text)') is not null and public.feature_on(f.me, 'name_sign_in')),
    'example_days', jsonb_build_object('on', to_regprocedure('public.planner_cities()') is not null and public.feature_on(f.me, 'example_days')))
  from (select auth.uid() me, public.feature_on(auth.uid(), 'legacy_manual_ai') old) f;
$$;

-- Without "together" no invitation, no trip and no request to join can be made. What is there already stays as it is. The owner in the SQL editor has no such door.
create or replace function public.together_door()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.feature_on(auth.uid(), 'together') then raise exception 'Inviting people is switched off for now.'; end if;
  return new;
end;
$$;
do $$
declare v text;
begin
  foreach v in array array['family_invites', 'trips', 'trip_crews', 'trip_invites', 'trip_requests'] loop
    if to_regclass('public.' || v) is not null then execute format('create or replace trigger together_door before insert on public.%I for each row execute function public.together_door()', v); end if;
  end loop;
end;
$$;

-- Counting stands behind the same switch now, with its countries.
create or replace function public.count_note(p_items jsonb, p_visitor uuid default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v record; v_today date := (now() at time zone 'utc')::date; v_day date; v_from text; v_new integer;
begin
  if not public.feature_on(auth.uid(), 'counting') or jsonb_typeof(p_items) is distinct from 'array' then return false; end if;
  -- The first of the day clears away what is old.
  if not exists (select 1 from public.count_days c where c.day = v_today) then delete from public.count_events e where e.day < v_today - 90; end if;
  for v in select x.item ->> 'k' as kind, x.item ->> 'n' as name, x.item ->> 'f' as page, x.item ->> 'd' as day, x.item -> 'again' is not distinct from 'true'::jsonb as again
      from jsonb_array_elements(p_items) with ordinality x(item, i) where x.i <= 50 and jsonb_typeof(x.item) = 'object' loop
    continue when v.name is null or not case v.kind
      when 'step' then v.name in ('site', 'app', 'plan', 'account', 'start', 'done', 'stopped', 'agreed')
      when 'town' then p_visitor is not null and v.name ~ '^[[:alpha:]][[:alpha:] .''-]{0,59}$'
      when 'try' then p_visitor is not null and v.name ~ '^[a-z][a-z0-9-]{1,39}:[a-z]$'
      when 'page' then v.name ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$'
      when 'click' then v.name ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$'
      when 'source' then v.name ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$'
      else false end;
    -- What waited for a connection comes with its day: today or one of the seven before.
    v_day := case when v.day is null then v_today else (select v_today - g from generate_series(0, 7) g where (v_today - g)::text = v.day) end;
    continue when v_day is null;
    v_from := case when v.kind in ('page', 'click') and v.page ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$' then v.page else '' end;
    -- Names are made by the page. Somebody who makes up more of them than any page has gets no new ones.
    continue when not exists (select 1 from public.count_days c where c.day = v_day and c.kind = v.kind and c.name = v.name and c.from_name = v_from)
      and (select count(*) from public.count_days c where c.day = v_day) >= 2000;
    insert into public.count_days as c (day, kind, name, from_name, n) values (v_day, v.kind, v.name, v_from, case when v.again then 0 else 1 end)
      on conflict (day, kind, name, from_name) do update set n = least(c.n + excluded.n, 1000000000);
    continue when p_visitor is null
      or (select count(*) from public.count_events e where e.visitor = p_visitor and e.day = v_day) >= 500
      or (select count(*) from public.count_events e where e.day = v_day) >= 50000;
    insert into public.count_events (visitor, day, kind, name, from_name) values (p_visitor, v_day, v.kind, v.name, v_from) on conflict do nothing;
    get diagnostics v_new = row_count;
    if v.kind = 'step' and v_new = 1 then
      update public.count_days c set people = c.people + 1 where c.day = v_day and c.kind = 'step' and c.name = v.name and c.from_name = '';
    end if;
  end loop;
  return true;
end;
$$;
create or replace function public.count_tries()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.feature_on(auth.uid(), 'counting') then return '[]'::jsonb; end if;
  update public.count_tries t set ended_at = now(), result = public.count_try_ways(t.id) where t.ended_at is null and t.started_at < now() - interval '80 days';
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'place', t.place, 'text', t.text) order by t.id), '[]'::jsonb) from public.count_tries t where t.ended_at is null);
end;
$$;
-- Asked before the banner: where nothing is counted, nobody is asked for a Yes.
create or replace function public.count_here()
returns boolean language sql stable security definer set search_path = '' as $$ select public.feature_on(auth.uid(), 'counting') $$;

revoke all on function public.app_words(text), public.person_country(), public.feature_on(uuid, text), public.together_door(), public.count_here() from public, anon, authenticated;
grant execute on function public.count_here() to anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on function public.app_words(text), public.person_country(), public.together_door() from service_role;
    grant execute on function public.feature_on(uuid, text) to service_role; -- nearby-places asks with it before Google is paid
  end if;
end;
$$;
commit;
