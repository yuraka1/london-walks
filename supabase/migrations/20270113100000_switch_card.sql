-- One answer with everything the page has to know: the switches of the person who asks, counting included. The phone keeps it for an hour. docs/FEATURE_FLAGS.md
-- After 20270112100000_place_ticket.sql. Safe to run again. Way back: run that one again; the page then asks count_here as before.
begin;
create or replace function public.app_flags()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'legacy_manual_ai', jsonb_build_object('see', f.old, 'on', f.old and 'yes' = any (public.app_words('legacy_manual_ai.on'))),
    'ai_planner', jsonb_build_object('on', public.feature_on(f.me, 'ai_planner')),
    'guide_discovery', jsonb_build_object('on', public.feature_on(f.me, 'guide_discovery')),
    'audio', jsonb_build_object('on', public.feature_on(f.me, 'audio')),
    'places_search', jsonb_build_object('on', public.feature_on(f.me, 'places_search')),
    'together', jsonb_build_object('on', public.feature_on(f.me, 'together')),
    'counting', jsonb_build_object('on', public.feature_on(f.me, 'counting')),
    -- These three belong to the test project (supabase/trial/): where their functions are not there, the switch does nothing.
    'creator_earnings', jsonb_build_object('on', to_regprocedure('public.demo_earnings(uuid)') is not null and public.feature_on(f.me, 'creator_earnings')),
    'name_sign_in', jsonb_build_object('on', to_regprocedure('public.reserve_trial_account(text)') is not null and public.feature_on(f.me, 'name_sign_in')),
    'example_days', jsonb_build_object('on', to_regprocedure('public.planner_cities()') is not null and public.feature_on(f.me, 'example_days')),
    'place', public.place_ticket())
  from (select auth.uid() me, public.feature_on(auth.uid(), 'legacy_manual_ai') old) f;
$$;
commit;
