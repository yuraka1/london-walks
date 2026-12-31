-- Our functions are not told by the network where a phone is, only the database is. So app_flags gives the phone a ticket: the country and an hour, signed.
-- The phone shows it to a function (header x-place), the function passes it on, and person_country believes it only with the right signature.
-- Without a ticket a switch that is for some countries is closed; a switch without countries does not ask. docs/FEATURE_FLAGS.md
-- After 20270111100000_settings.sql. Safe to run again.
begin;
create table if not exists public.app_secret (
  only_one boolean primary key default true check (only_one),
  value text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
insert into public.app_secret default values on conflict do nothing;
alter table public.app_secret enable row level security;
revoke all on public.app_secret from public, anon, authenticated;

create or replace function public.place_sign(p_text text)
returns text language sql stable security definer set search_path = '' as $$
  select encode(extensions.hmac(p_text, s.value, 'sha256'), 'hex') from public.app_secret s;
$$;
create or replace function public.person_country()
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_headers jsonb; v_parts text[];
begin
  v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  if current_setting('role', true) is distinct from 'service_role' then return lower(v_headers ->> 'cf-ipcountry'); end if;
  -- One of our functions asks for somebody else: gb.1798757285.signature
  v_parts := regexp_match(v_headers ->> 'x-place', '^([a-z]{2})\.([0-9]{10})\.([0-9a-f]{64})$');
  if v_parts is null or v_parts[2]::bigint < extract(epoch from now()) or v_parts[3] is distinct from public.place_sign(v_parts[1] || '.' || v_parts[2]) then return null; end if;
  return v_parts[1];
exception when others then return null;
end;
$$;
-- Good for twelve hours. The app asks for its switches at every start and every hour, so it has a fresh one.
create or replace function public.place_ticket()
returns text language sql stable security definer set search_path = '' as $$
  select t.text || '.' || public.place_sign(t.text) from (select c.country || '.' || (extract(epoch from now())::bigint + 43200) as text from (select public.person_country() country) c where c.country ~ '^[a-z]{2}$' and c.country <> 'xx') t;
$$;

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
    'example_days', jsonb_build_object('on', to_regprocedure('public.planner_cities()') is not null and public.feature_on(f.me, 'example_days')),
    'place', public.place_ticket())
  from (select auth.uid() me, public.feature_on(auth.uid(), 'legacy_manual_ai') old) f;
$$;
revoke all on function public.place_sign(text), public.place_ticket(), public.person_country() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then revoke all on function public.place_sign(text), public.place_ticket(), public.person_country() from service_role; end if;
end;
$$;
commit;
