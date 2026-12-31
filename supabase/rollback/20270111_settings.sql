-- The way back from 20270111100000_settings.sql. The first of the way back. The switches go back into planner_settings.data.
-- Single addresses, lists, countries and regions are not known there: a switch that had them is OFF afterwards, so look at the table first.
-- Then run these four again, one after the other, before anybody uses the app: migrations/20270107100000_feature_flags.sql,
-- 20270108100000_admin_switch.sql, 20270109100000_counting.sql, 20270110100000_experiments.sql. Until then everything behind a switch is closed.
begin;
do $$
begin
  if to_regclass('public.app_settings') is null then return; end if;
  update public.planner_settings p set data = p.data || coalesce((select jsonb_object_agg(s.key, jsonb_build_object('who', btrim(lower(s.value)))
      || case when s.key = 'legacy_manual_ai' then jsonb_build_object('on', exists (select 1 from public.app_settings o where o.key = 'legacy_manual_ai.on' and btrim(lower(o.value)) = 'yes')) else '{}'::jsonb end)
    from public.app_settings s where s.key in ('ai_planner', 'legacy_manual_ai', 'guide_discovery', 'audio', 'creator_earnings', 'counting') and btrim(lower(s.value)) in ('everyone', 'testers', 'admins')
      and not exists (select 1 from public.app_settings c where c.key = s.key || '.countries' and btrim(c.value) <> '')), '{}'::jsonb);
end;
$$;
do $$
declare v text;
begin
  foreach v in array array['family_invites', 'trips', 'trip_crews', 'trip_invites', 'trip_requests'] loop
    if to_regclass('public.' || v) is not null then execute format('drop trigger if exists together_door on public.%I', v); end if;
  end loop;
end;
$$;
drop function if exists public.together_door(), public.count_here(), public.person_country(), public.app_words(text);
drop table if exists public.app_settings;
commit;
