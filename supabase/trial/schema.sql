-- Only for the test project of the trial. NEVER for the live database: that is why it does not lie in migrations/.
-- Demonstration places stand in tables of their own, so all of them can go without touching a walk of anybody.
create table if not exists public.demo_cities (
  id text primary key,
  data jsonb not null check (jsonb_typeof(data) = 'object')
);
create table if not exists public.demo_places (
  id text primary key,
  city_id text not null references public.demo_cities(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object')
);
create index if not exists demo_places_city_idx on public.demo_places(city_id);
-- Accounts people make for the trial with a login of their own choice. Everything of them can be deleted with them.
create table if not exists public.trial_accounts (
  user_id uuid references auth.users(id) on delete cascade,
  address text not null check (address ~ '^[0-9a-f]{64}$'),
  made_at timestamptz not null default now()
);
create index if not exists trial_accounts_made_idx on public.trial_accounts(made_at);
alter table public.demo_cities enable row level security;
alter table public.demo_places enable row level security;
alter table public.trial_accounts enable row level security;
revoke all on public.demo_cities, public.demo_places, public.trial_accounts from public, anon, authenticated;

-- What the planner asks for. The live project will get a function of the same name with a real source one day; until then there is none.
create or replace function public.planner_cities()
returns jsonb language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.data ->> 'name', 'country', c.data ->> 'country', 'currency', c.data ->> 'currency', 'demo', true) order by c.data ->> 'name'), '[]'::jsonb) from public.demo_cities c;
$$;
-- By name in several languages, or the nearest city within 40 km of a point.
create or replace function public.planner_places(p_destination text, p_lat double precision, p_lon double precision)
returns jsonb language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_city public.demo_cities%rowtype;
  v_name text := lower(btrim(regexp_replace(coalesce(p_destination, ''), '\s+', ' ', 'g')));
begin
  if v_name <> '' then
    select c.* into v_city from public.demo_cities c, jsonb_array_elements_text(c.data -> 'aliases') a(name)
    where v_name = a.name or v_name ~ ('(^|[ ,])' || a.name || '($|[ ,])') order by length(a.name) desc limit 1;
  elsif p_lat is not null and p_lon is not null then
    select c.* into v_city from public.demo_cities c
    where abs((c.data ->> 'lat')::float - p_lat) < 0.36 and abs((c.data ->> 'lon')::float - p_lon) * cos(radians(p_lat)) < 0.36
    order by abs((c.data ->> 'lat')::float - p_lat) + abs((c.data ->> 'lon')::float - p_lon) limit 1;
  end if;
  if v_city.id is null then return null; end if;
  return jsonb_build_object('city', (v_city.data - 'aliases') || jsonb_build_object('id', v_city.id, 'demo', true),
    'places', (select coalesce(jsonb_agg(p.data || jsonb_build_object('id', p.id) order by length(p.id), p.id), '[]'::jsonb) from public.demo_places p where p.city_id = v_city.id));
end;
$$;

-- A new trial account: at most ten a day from one address and two hundred for all.
create or replace function public.reserve_trial_account(p_address text)
returns boolean language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.feature_on(null, 'name_sign_in') then return false; end if;
  perform pg_advisory_xact_lock(hashtext('trial_accounts'));
  if (select count(*) from public.trial_accounts t where t.made_at > now() - interval '1 day' and t.address = p_address) >= 10
    or (select count(*) from public.trial_accounts t where t.made_at > now() - interval '1 day') >= 200 then return false; end if;
  insert into public.trial_accounts(address) values (p_address);
  return true;
end;
$$;
revoke all on function public.planner_cities(), public.planner_places(text,double precision,double precision), public.reserve_trial_account(text) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.planner_cities(), public.planner_places(text,double precision,double precision), public.reserve_trial_account(text) to service_role;
  end if;
end;
$$;
