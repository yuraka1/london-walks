-- The way back from 20270108100000_admin_switch.sql. The first of the way back, before 20270107_feature_flags.sql.
-- The list of admins goes. The switches know nobody, testers and everyone again, for legacy_manual_ai too, so look at its setting first:
-- “admins” is a word they do not know, and then the old way is closed for everybody.
begin;
do $$
begin
  if to_regprocedure('public.feature_on(uuid,text)') is null then return; end if;
  create or replace function public.feature_on(p_user uuid, p_name text)
  returns boolean language sql stable security definer set search_path = '' as $f$
  select coalesce((select s.data -> p_name ->> 'who' = 'everyone'
      or s.data -> p_name ->> 'who' = 'testers' and exists (select 1 from public.app_testers t where t.user_id = p_user) from public.planner_settings s), false);
$f$;
end;
$$;
do $$
begin
  if to_regprocedure('public.count_planner_use_inside(uuid)') is null then return; end if;
  drop function public.count_planner_use(uuid);
  alter function public.count_planner_use_inside(uuid) rename to count_planner_use;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.count_planner_use(uuid) to service_role; end if;
end;
$$;
drop table if exists public.app_admins;
commit;
