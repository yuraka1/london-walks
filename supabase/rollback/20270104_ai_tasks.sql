-- Way back of 20270104100000_ai_tasks.sql. Afterwards run 20270103100000_guest_planner.sql again: it brings back the functions of before.
-- Walks, guides and prices that people have saved stay. The list of testers and the record of these questions go.
do $$ begin if to_regprocedure('public.feature_on(uuid,text)') is not null then raise exception 'First run rollback/20270107_feature_flags.sql'; end if; end; $$;
drop function if exists public.app_flags();
drop table if exists public.app_testers;
update public.planner_settings set data = data - 'legacy_manual_ai' - 'writers' - 'lookers' - 'person_looks' - 'guest_looks';
delete from public.ai_runs where task not in ('plan', 'change');
alter table public.ai_runs drop constraint if exists ai_runs_task_check;
alter table public.ai_runs add constraint ai_runs_task_check check (task in ('plan', 'change'));
