-- What the planner has done: who asked, how long it took, what it cost, and the answer for a week, so that a repeated request
-- gets the same plan and is not paid twice. Neither the question nor the words of the model are kept.
-- Only the function plan-trip comes here, with the service role. Safe to run again.
-- Way back: drop function public.begin_ai_run(uuid,uuid,text,text,text), public.finish_ai_run(uuid,text,jsonb,integer,integer,integer,numeric); drop table public.ai_runs;
create table if not exists public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ask uuid not null,
  mark text not null check (mark ~ '^[0-9a-f]{64}$'),
  state text not null default 'running' check (state in ('running', 'done', 'failed')),
  tries integer not null default 1,
  provider text not null check (char_length(provider) <= 40),
  model text not null check (char_length(model) <= 120),
  started_at timestamptz not null default now(),
  ms integer,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  cost_usd numeric(10,6),
  error_code text check (char_length(error_code) <= 40),
  answer jsonb check (octet_length(answer::text) <= 200000),
  unique (user_id, ask)
);
create index if not exists ai_runs_started_idx on public.ai_runs(started_at);
alter table public.ai_runs enable row level security;
revoke all on public.ai_runs from public, anon, authenticated;

-- 'go' with the number of the run, 'done' with the answer, or why not.
create or replace function public.begin_ai_run(p_user uuid, p_ask uuid, p_mark text, p_provider text, p_model text)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_person constant integer := 5;
  v_all constant integer := 100;
  v_month constant integer := 1000;
  v_run public.ai_runs%rowtype;
  v_id uuid;
begin
  -- One at a time, so parallel requests cannot pass a limit together.
  perform pg_advisory_xact_lock(hashtext('ai_runs'));
  update public.ai_runs r set answer = null where r.answer is not null and r.started_at < now() - interval '7 days';
  delete from public.ai_runs r where r.started_at < now() - interval '90 days';
  select * into v_run from public.ai_runs r where r.user_id = p_user and r.ask = p_ask;
  if found then
    if v_run.mark <> p_mark then return jsonb_build_object('state', 'other'); end if;
    if v_run.state = 'done' and v_run.answer is not null then return jsonb_build_object('state', 'done', 'answer', v_run.answer); end if;
  end if;
  -- One that has not come to an end in three minutes will not.
  if exists (select 1 from public.ai_runs r where r.user_id = p_user and r.state = 'running' and r.started_at > now() - interval '3 minutes') then return jsonb_build_object('state', 'busy'); end if;
  if (select coalesce(sum(r.tries), 0) from public.ai_runs r where r.started_at >= date_trunc('month', now())) >= v_month then return jsonb_build_object('state', 'month'); end if;
  if (select coalesce(sum(r.tries), 0) from public.ai_runs r where r.started_at >= date_trunc('day', now())) >= v_all then return jsonb_build_object('state', 'day'); end if;
  if (select coalesce(sum(r.tries), 0) from public.ai_runs r where r.user_id = p_user and r.started_at >= date_trunc('day', now())) >= v_person then return jsonb_build_object('state', 'you'); end if;
  insert into public.ai_runs as r (user_id, ask, mark, provider, model) values (p_user, p_ask, p_mark, p_provider, p_model)
  on conflict (user_id, ask) do update set state = 'running', tries = r.tries + 1, provider = excluded.provider, model = excluded.model, started_at = now(), ms = null, error_code = null, answer = null
  returning r.id into v_id;
  return jsonb_build_object('state', 'go', 'run', v_id);
end;
$$;

-- Tokens and cost of a second try are added to those of the first.
create or replace function public.finish_ai_run(p_run uuid, p_code text, p_answer jsonb, p_ms integer, p_tokens_in integer, p_tokens_out integer, p_cost numeric)
returns boolean language plpgsql security definer
set search_path = ''
as $$
begin
  update public.ai_runs r set state = case when p_code is null then 'done' else 'failed' end, error_code = p_code, answer = case when p_code is null then p_answer end, ms = p_ms,
    tokens_in = r.tokens_in + p_tokens_in, tokens_out = r.tokens_out + p_tokens_out, cost_usd = case when p_cost is null then r.cost_usd else coalesce(r.cost_usd, 0) + p_cost end
  where r.id = p_run and r.state = 'running';
  return found;
end;
$$;
revoke all on function public.begin_ai_run(uuid,uuid,text,text,text), public.finish_ai_run(uuid,text,jsonb,integer,integer,integer,numeric) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.begin_ai_run(uuid,uuid,text,text,text), public.finish_ai_run(uuid,text,jsonb,integer,integer,integer,numeric) to service_role;
  end if;
end;
$$;
