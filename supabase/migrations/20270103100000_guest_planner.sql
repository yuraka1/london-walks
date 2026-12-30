-- The planner for people without an account, its limits as settings, and saving a walk exactly once after signing in.
-- A guest has a random pass that ends by itself. The database knows only its fingerprint. The plan of a guest stays on the phone:
-- there is no guest trip here that somebody else could open or take over. docs/TRIAL.md
-- Only the function plan-trip comes to the first four, with the service role. Safe to run again.
-- Way back: supabase/rollback/20270103_guest_planner.sql

-- One row. What is not written there has the value that stands in planner_number().
create table if not exists public.planner_settings (
  only_row boolean primary key default true check (only_row),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object')
);
insert into public.planner_settings default values on conflict do nothing;

create table if not exists public.guest_passes (
  id uuid primary key default gen_random_uuid(),
  mark text not null unique check (mark ~ '^[0-9a-f]{64}$'),       -- fingerprint of the pass, never the pass
  address text not null check (address ~ '^[0-9a-f]{64}$'),        -- fingerprint of the address with a secret, to limit new passes
  made_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index if not exists guest_passes_address_idx on public.guest_passes(address, made_at);

-- Questions that cost nothing at the model: sums and tickets. Counted for a person or a pass and a day.
create table if not exists public.planner_uses (
  who uuid not null,
  day date not null default current_date,
  uses integer not null default 0,
  primary key (who, day)
);

alter table public.ai_runs alter column user_id drop not null;
alter table public.ai_runs add column if not exists guest_id uuid;   -- no foreign key: what was used still counts when the pass is gone
alter table public.ai_runs add column if not exists address text check (address ~ '^[0-9a-f]{64}$');
alter table public.ai_runs add column if not exists task text not null default 'plan' check (task in ('plan', 'change'));
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ai_runs_one_asker') then
    alter table public.ai_runs add constraint ai_runs_one_asker check ((user_id is null) <> (guest_id is null));
  end if;
end;
$$;
create unique index if not exists ai_runs_guest_ask_idx on public.ai_runs(guest_id, ask) where guest_id is not null;

alter table public.planner_settings enable row level security;
alter table public.guest_passes enable row level security;
alter table public.planner_uses enable row level security;
revoke all on public.planner_settings, public.guest_passes, public.planner_uses from public, anon, authenticated;

create or replace function public.planner_number(p_name text)
returns numeric language sql stable
set search_path = ''
as $$
  select coalesce(
    (select case when jsonb_typeof(s.data -> p_name) = 'number' then (s.data ->> p_name)::numeric end from public.planner_settings s),
    case p_name
      when 'person_day' then 15 when 'guest_pass' then 8 when 'address_day' then 24 when 'guests_day' then 60
      when 'all_day' then 100 when 'month' then 1000 when 'usd_day' then 1 when 'usd_month' then 10
      when 'pass_hours' then 24 when 'passes_address_day' then 12 when 'passes_day' then 300 when 'uses_day' then 400
    end, 0);
$$;

-- 'ok' and when it ends, or why there is none.
create or replace function public.open_guest_pass(p_mark text, p_address text)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_ends timestamptz := now() + make_interval(hours => public.planner_number('pass_hours')::integer);
begin
  perform pg_advisory_xact_lock(hashtext('guest_passes'));
  delete from public.guest_passes g where g.ends_at < now() - interval '1 day' and g.made_at < now() - interval '1 day';
  delete from public.planner_uses u where u.day < current_date - 2;
  if (select count(*) from public.guest_passes g where g.address = p_address and g.made_at > now() - interval '1 day') >= public.planner_number('passes_address_day') then return jsonb_build_object('state', 'address'); end if;
  if (select count(*) from public.guest_passes g where g.made_at > now() - interval '1 day') >= public.planner_number('passes_day') then return jsonb_build_object('state', 'day'); end if;
  insert into public.guest_passes(mark, address, ends_at) values (p_mark, p_address, v_ends);
  return jsonb_build_object('state', 'ok', 'ends', v_ends);
end;
$$;

create or replace function public.find_guest_pass(p_mark text)
returns uuid language sql stable security definer
set search_path = ''
as $$
  select g.id from public.guest_passes g where g.mark = p_mark and g.ends_at > now();
$$;

create or replace function public.count_planner_use(p_who uuid)
returns boolean language plpgsql security definer
set search_path = ''
as $$
declare
  v_uses integer;
begin
  insert into public.planner_uses as u (who, uses) values (p_who, 1) on conflict (who, day) do update set uses = u.uses + 1 returning u.uses into v_uses;
  return v_uses <= public.planner_number('uses_day');
end;
$$;

-- 'go' with the number of the run and who may write, 'done' with the answer, or why not.
drop function if exists public.begin_ai_run(uuid,uuid,text,text,text);
create or replace function public.begin_ai_run(p_user uuid, p_guest uuid, p_address text, p_ask uuid, p_mark text, p_task text)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_run public.ai_runs%rowtype;
  v_id uuid;
  v_day timestamptz := date_trunc('day', now());
  v_month timestamptz := date_trunc('month', now());
begin
  if (p_user is null) = (p_guest is null) then raise exception 'One asker is needed'; end if;
  -- One at a time, so parallel requests cannot pass a limit together.
  perform pg_advisory_xact_lock(hashtext('ai_runs'));
  update public.ai_runs r set answer = null where r.answer is not null and r.started_at < now() - case when r.guest_id is null then interval '7 days' else interval '1 day' end;
  delete from public.ai_runs r where r.started_at < now() - interval '90 days';
  select * into v_run from public.ai_runs r where r.ask = p_ask and (r.user_id = p_user or r.guest_id = p_guest);
  if found then
    if v_run.mark <> p_mark then return jsonb_build_object('state', 'other'); end if;
    if v_run.state = 'done' and v_run.answer is not null then return jsonb_build_object('state', 'done', 'answer', v_run.answer); end if;
  end if;
  -- One that has not come to an end in three minutes will not.
  if exists (select 1 from public.ai_runs r where (r.user_id = p_user or r.guest_id = p_guest) and r.state = 'running' and r.started_at > now() - interval '3 minutes') then return jsonb_build_object('state', 'busy'); end if;
  if (select coalesce(sum(r.tries), 0) >= public.planner_number('month') or coalesce(sum(r.cost_usd), 0) >= public.planner_number('usd_month') from public.ai_runs r where r.started_at >= v_month) then return jsonb_build_object('state', 'month'); end if;
  if (select coalesce(sum(r.tries), 0) >= public.planner_number('all_day') or coalesce(sum(r.cost_usd), 0) >= public.planner_number('usd_day') from public.ai_runs r where r.started_at >= v_day) then return jsonb_build_object('state', 'day'); end if;
  if p_user is not null then
    if (select coalesce(sum(r.tries), 0) from public.ai_runs r where r.user_id = p_user and r.started_at >= v_day) >= public.planner_number('person_day') then return jsonb_build_object('state', 'you'); end if;
  else
    -- Guests together have a share of their own, so they never use up what people with an account have.
    if (select coalesce(sum(r.tries), 0) from public.ai_runs r where r.guest_id is not null and r.started_at >= v_day) >= public.planner_number('guests_day') then return jsonb_build_object('state', 'guests'); end if;
    if (select coalesce(sum(r.tries), 0) from public.ai_runs r where r.guest_id = p_guest) >= public.planner_number('guest_pass')
      or (select coalesce(sum(r.tries), 0) from public.ai_runs r where r.guest_id is not null and r.address = p_address and r.started_at >= v_day) >= public.planner_number('address_day') then return jsonb_build_object('state', 'guest'); end if;
  end if;
  if v_run.id is not null then
    update public.ai_runs r set state = 'running', tries = r.tries + 1, provider = 'none', model = 'none', started_at = now(), ms = null, error_code = null, answer = null where r.id = v_run.id returning r.id into v_id;
  else
    insert into public.ai_runs (user_id, guest_id, address, ask, mark, task, provider, model) values (p_user, p_guest, case when p_guest is not null then p_address end, p_ask, p_mark, p_task, 'none', 'none') returning id into v_id;
  end if;
  return jsonb_build_object('state', 'go', 'run', v_id, 'chain', (select s.data -> 'chain' from public.planner_settings s));
end;
$$;

-- Tokens and cost of a second try are added to those of the first. The provider and the model are the ones that really answered.
drop function if exists public.finish_ai_run(uuid,text,jsonb,integer,integer,integer,numeric);
create or replace function public.finish_ai_run(p_run uuid, p_code text, p_answer jsonb, p_ms integer, p_tokens_in integer, p_tokens_out integer, p_cost numeric, p_provider text, p_model text)
returns boolean language plpgsql security definer
set search_path = ''
as $$
begin
  update public.ai_runs r set state = case when p_code is null then 'done' else 'failed' end, error_code = p_code, answer = case when p_code is null then p_answer end, ms = p_ms, provider = p_provider, model = p_model,
    tokens_in = r.tokens_in + p_tokens_in, tokens_out = r.tokens_out + p_tokens_out, cost_usd = case when p_cost is null then r.cost_usd else coalesce(r.cost_usd, 0) + p_cost end
  where r.id = p_run and r.state = 'running';
  return found;
end;
$$;

-- What the walk was planned for: how many people, the budget, the wishes. The family of the walk reads it, who may edit the walk changes it.
create table if not exists public.route_plans (
  route_id uuid primary key references public.routes(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8000),
  updated_at timestamptz not null default now()
);
alter table public.route_plans enable row level security;
revoke all on public.route_plans from public, anon, authenticated;
grant select, insert, update on public.route_plans to authenticated;
drop policy if exists route_plans_select on public.route_plans;
create policy route_plans_select on public.route_plans for select to authenticated using (public.can_view_route(route_id));
drop policy if exists route_plans_insert on public.route_plans;
create policy route_plans_insert on public.route_plans for insert to authenticated with check (public.can_edit_route(route_id));
drop policy if exists route_plans_update on public.route_plans;
create policy route_plans_update on public.route_plans for update to authenticated using (public.can_edit_route(route_id)) with check (public.can_edit_route(route_id));

-- The number the phone made up for a walk, so that a save that is sent twice makes one walk.
create table if not exists public.saved_walks (
  user_id uuid not null references auth.users(id) on delete cascade,
  key uuid not null,
  route_id uuid not null references public.routes(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.saved_walks enable row level security;
revoke all on public.saved_walks from public, anon, authenticated;

create or replace function public.save_walk_once(p_key uuid, p_title text, p_city text, p_date date, p_start time, p_stops jsonb, p_days jsonb, p_plan jsonb)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_family uuid;
  v_route uuid;
begin
  if v_me is null then raise exception 'Authentication required'; end if;
  if p_key is null or p_stops is null or jsonb_typeof(p_stops) <> 'array' or jsonb_array_length(p_stops) not between 1 and 100 then raise exception 'The walk has no stops'; end if;
  perform pg_advisory_xact_lock(hashtext('save_walk'), hashtext(v_me::text));
  select w.route_id into v_route from public.saved_walks w where w.user_id = v_me and w.key = p_key;
  if found then return jsonb_build_object('route', v_route, 'again', true); end if;
  -- The same family the app shows: the one joined last. Somebody without one gets one, because walks belong to a family.
  select m.family_id into v_family from public.family_members m where m.user_id = v_me order by m.joined_at desc limit 1;
  if v_family is null then v_family := public.create_family('Our family'); end if;
  -- These check the rights of the person themselves.
  v_route := public.create_family_route(v_family, p_title, p_city, p_date, p_start);
  perform public.replace_family_route_stops(v_route, (select jsonb_agg((x.s - 'id') || jsonb_build_object('id', null, 'position', x.n - 1) order by x.n) from jsonb_array_elements(p_stops) with ordinality x(s, n)));
  update public.route_stops r set place_kind = x.s ->> 'place_kind' from jsonb_array_elements(p_stops) with ordinality x(s, n) where r.route_id = v_route and r.position = x.n - 1 and x.s ->> 'place_kind' is not null;
  if jsonb_typeof(p_days) = 'array' and jsonb_array_length(p_days) > 1 then
    perform public.replace_route_day_plan(v_route, (select jsonb_agg((d.d - 'stops') || jsonb_build_object('stops', coalesce((select jsonb_agg(jsonb_build_object('stop_id', r.id, 'position', p.n - 1, 'status', 'planned') order by p.n)
      from jsonb_array_elements_text(d.d -> 'positions') with ordinality p(at, n) join public.route_stops r on r.route_id = v_route and r.position = p.at::integer), '[]'::jsonb)) order by d.n) from jsonb_array_elements(p_days) with ordinality d(d, n)));
  end if;
  if jsonb_typeof(p_plan) = 'object' then insert into public.route_plans(route_id, data) values (v_route, p_plan); end if;
  insert into public.saved_walks(user_id, key, route_id) values (v_me, p_key, v_route);
  return jsonb_build_object('route', v_route, 'again', false);
end;
$$;

revoke all on function public.planner_number(text), public.open_guest_pass(text,text), public.find_guest_pass(text), public.count_planner_use(uuid), public.begin_ai_run(uuid,uuid,text,uuid,text,text), public.finish_ai_run(uuid,text,jsonb,integer,integer,integer,numeric,text,text), public.save_walk_once(uuid,text,text,date,time,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.save_walk_once(uuid,text,text,date,time,jsonb,jsonb,jsonb) to authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.planner_number(text), public.open_guest_pass(text,text), public.find_guest_pass(text), public.count_planner_use(uuid), public.begin_ai_run(uuid,uuid,text,uuid,text,text), public.finish_ai_run(uuid,text,jsonb,integer,integer,integer,numeric,text,text) to service_role;
  end if;
end;
$$;
