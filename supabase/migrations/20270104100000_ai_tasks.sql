-- Everything the app asks a model for goes through one function of the server, ai-task: more kinds of questions, a limit of their own for
-- searches of the web, and the switch that brings the way of before back, where questions are copied to ChatGPT by hand. docs/AI_TASKS.md
-- Nothing of a walk is touched. Safe to run again. Way back: supabase/rollback/20270104_ai_tasks.sql

alter table public.ai_runs drop constraint if exists ai_runs_task_check;
alter table public.ai_runs add constraint ai_runs_task_check check (task in ('plan', 'change', 'route', 'ideas', 'fit', 'trip', 'hours', 'guides', 'prices'));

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
      when 'person_looks' then 12 when 'guest_looks' then 3
    end, 0);
$$;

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
  -- A search of the web costs several times as much as a plan, so there are fewer of them.
  if p_task in ('hours', 'guides', 'prices') and (select coalesce(sum(r.tries), 0) from public.ai_runs r where (r.user_id = p_user and r.started_at >= v_day or r.guest_id = p_guest) and r.task in ('hours', 'guides', 'prices')) >= public.planner_number(case when p_user is null then 'guest_looks' else 'person_looks' end) then return jsonb_build_object('state', 'looks'); end if;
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
  return (select jsonb_build_object('state', 'go', 'run', v_id, 'chain', s.data -> 'chain', 'writers', s.data -> 'writers', 'lookers', s.data -> 'lookers') from public.planner_settings s);
end;
$$;

-- ---- The switch legacy_manual_ai ----
-- It stands in planner_settings.data and is changed by the owner in the SQL editor of Supabase, without a new version of the app:
--   update public.planner_settings set data = data || '{"legacy_manual_ai": {"who": "testers", "on": false}}';
-- who: nobody, testers or everyone may see the switch in the menu. on: how it stands for them until they touch it.
-- "everyone" with "on" true brings the way of before back for all, for a day on which the providers do not answer.
create table if not exists public.app_testers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.app_testers enable row level security;
revoke all on public.app_testers from public, anon, authenticated;

-- Says only what is true for the person who asks: not who the testers are, and none of the other settings.
create or replace function public.app_flags()
returns jsonb language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('legacy_manual_ai', jsonb_build_object('see', x.see, 'on', x.see and f.flag -> 'on' = 'true'::jsonb))
  from (select coalesce((select s.data -> 'legacy_manual_ai' from public.planner_settings s), '{}'::jsonb) flag) f,
    lateral (select coalesce(f.flag ->> 'who' = 'everyone' or f.flag ->> 'who' = 'testers' and exists (select 1 from public.app_testers t where t.user_id = auth.uid()), false) see) x;
$$;
revoke all on function public.app_flags() from public;
grant execute on function public.app_flags() to anon, authenticated;

revoke all on function public.planner_number(text), public.begin_ai_run(uuid,uuid,text,uuid,text,text) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.planner_number(text), public.begin_ai_run(uuid,uuid,text,uuid,text,text) to service_role;
  end if;
end;
$$;
