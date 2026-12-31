-- Way back of 20270103100000_guest_planner.sql. Walks that were saved stay. Afterwards run 20261231130000_ai_runs.sql again:
-- it brings back the two functions of before.
do $$ begin if to_regprocedure('public.feature_on(uuid,text)') is not null then raise exception 'First run rollback/20270107_feature_flags.sql'; end if; end; $$;
drop function if exists public.save_walk_once(uuid,text,text,date,time,jsonb,jsonb,jsonb);
drop function if exists public.begin_ai_run(uuid,uuid,text,uuid,text,text);
drop function if exists public.finish_ai_run(uuid,text,jsonb,integer,integer,integer,numeric,text,text);
drop function if exists public.open_guest_pass(text,text), public.find_guest_pass(text), public.count_planner_use(uuid);
drop table if exists public.saved_walks, public.route_plans, public.guest_passes, public.planner_uses;
drop index if exists public.ai_runs_guest_ask_idx;
delete from public.ai_runs where user_id is null;
alter table public.ai_runs drop constraint if exists ai_runs_one_asker, drop column if exists guest_id, drop column if exists address, drop column if exists task, alter column user_id set not null;
drop function if exists public.planner_number(text);
drop table if exists public.planner_settings;
