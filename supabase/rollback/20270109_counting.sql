-- The way back from 20270109100000_counting.sql. Everything that was counted goes with it. It stands alone: no other way back needs it, best run first.
begin;
drop function if exists public.count_note(jsonb, uuid);
drop function if exists public.count_forget(uuid);
drop function if exists public.count_report(integer);
drop table if exists public.count_events;
drop table if exists public.count_days;
update public.planner_settings set data = data - 'counting' where data ? 'counting';
commit;
