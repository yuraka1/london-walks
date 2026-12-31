-- One product, one code: what is not for everybody yet stands behind a switch. docs/FEATURE_FLAGS.md
-- The switches stand where legacy_manual_ai stands already, in planner_settings.data, and only the owner of the project changes them, in the SQL editor:
--   update public.planner_settings set data = data || '{"guide_discovery": {"who": "testers"}}';
-- who: nobody, testers (the list app_testers) or everyone. What is not set is nobody. A guest is never a tester.
-- The page only hides. What a switch closes is closed here, whoever asks and with whatever page. Safe to run again.
begin;

create or replace function public.feature_on(p_user uuid, p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.data -> p_name ->> 'who' = 'everyone'
      or s.data -> p_name ->> 'who' = 'testers' and exists (select 1 from public.app_testers t where t.user_id = p_user) from public.planner_settings s), false);
$$;

-- What is true for the person who asks, and nothing about others. The earnings are a demonstration of the test project (supabase/trial/earnings.sql):
-- where its function is not there, the switch does nothing.
create or replace function public.app_flags()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'legacy_manual_ai', jsonb_build_object('see', f.old, 'on', f.old and (select s.data -> 'legacy_manual_ai' -> 'on' from public.planner_settings s) is not distinct from 'true'::jsonb),
    'ai_planner', jsonb_build_object('on', public.feature_on(f.me, 'ai_planner')),
    'guide_discovery', jsonb_build_object('on', public.feature_on(f.me, 'guide_discovery')),
    'audio', jsonb_build_object('on', public.feature_on(f.me, 'audio')),
    'creator_earnings', jsonb_build_object('on', to_regprocedure('public.demo_earnings(uuid)') is not null and public.feature_on(f.me, 'creator_earnings')))
  from (select auth.uid() me, public.feature_on(auth.uid(), 'legacy_manual_ai') old) f;
$$;

-- The functions stay as they are under another name that nobody outside can call, and a door with the switch gets the old name.
-- When one of the files before this one is run again, it puts its function back without the door: then run this one after it.
do $$
declare v record;
begin
  for v in select * from (values
    ('open_guest_pass', 'text,text'), ('begin_ai_run', 'uuid,uuid,text,uuid,text,text'), ('guide_piece', 'uuid,uuid'), ('guide_card', 'uuid,uuid'), ('guide_tours_for', 'uuid,text,double precision,double precision'), ('guide_tour_for', 'uuid,uuid'), ('guide_here_for', 'uuid,jsonb'),
    ('guide_profile', 'uuid'), ('guide_story', 'uuid'), ('guide_area', 'text,text,double precision,double precision'), ('guide_recommended', 'jsonb'), ('audio_here', 'jsonb')) x(name, args)
  loop
    if (select strpos(p.prosrc, v.name || '_inside') = 0 from pg_catalog.pg_proc p where p.oid = to_regprocedure(format('public.%s(%s)', v.name, v.args))) then
      execute format('drop function if exists public.%I(%s)', v.name || '_inside', v.args);
      execute format('alter function public.%I(%s) rename to %I', v.name, v.args, v.name || '_inside');
    end if;
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', v.name || '_inside', v.args);
  end loop;
end;
$$;

-- Without an account the planner is there only when it is there for everyone: then a guest gets no pass either.
create or replace function public.open_guest_pass(p_mark text, p_address text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.feature_on(null, 'ai_planner') then return jsonb_build_object('state', 'off'); end if;
  return public.open_guest_pass_inside(p_mark, p_address);
end;
$$;
create or replace function public.begin_ai_run(p_user uuid, p_guest uuid, p_address text, p_ask uuid, p_mark text, p_task text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.feature_on(p_user, 'ai_planner') then return jsonb_build_object('state', 'off'); end if;
  return public.begin_ai_run_inside(p_user, p_guest, p_address, p_ask, p_mark, p_task);
end;
$$;

-- Without audio a tour, a series or a place has only what is to read, and the time of it is counted so.
create or replace function public.guide_piece(p_user uuid, p_content uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.guide_piece_inside(p_user, c.id) from public.guide_content c where c.id = p_content and (c.kind <> 'audio' or public.feature_on(p_user, 'audio'));
$$;
create or replace function public.guide_card(p_user uuid, p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select x.card || case when public.feature_on(p_user, 'audio') then '{}'::jsonb else jsonb_build_object('contentSeconds', (select coalesce(sum(c.seconds), 0) from public.guide_content c
      where c.kind <> 'audio' and c.withdrawn_at is null and c.published_at <= now() and c.id in (select q.content_id from public.guide_tour_parts q where q.tour_id = p_tour))) end
    from (select public.guide_card_inside(p_user, p_tour) card) x where x.card is not null;
$$;

create or replace function public.guide_tours_for(p_user uuid, p_city text, p_lat double precision, p_lon double precision)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.feature_on(p_user, 'guide_discovery') then public.guide_tours_for_inside(p_user, p_city, p_lat, p_lon) else '[]'::jsonb end $$;
create or replace function public.guide_tour_for(p_user uuid, p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.feature_on(p_user, 'guide_discovery') then public.guide_tour_for_inside(p_user, p_tour) end $$;
create or replace function public.guide_here_for(p_user uuid, p_places jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.feature_on(p_user, 'guide_discovery') then public.guide_here_for_inside(p_user, p_places) else '[]'::jsonb end $$;
create or replace function public.guide_profile(p_creator uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.feature_on(auth.uid(), 'guide_discovery') then public.guide_profile_inside(p_creator) end $$;
create or replace function public.guide_story(p_content uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.feature_on(auth.uid(), 'guide_discovery') then public.guide_story_inside(p_content) end $$;
create or replace function public.guide_area(p_city text, p_lang text default 'en', p_lat double precision default null, p_lon double precision default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.feature_on(auth.uid(), 'guide_discovery') then public.guide_area_inside(p_city, p_lang, p_lat, p_lon) end $$;
create or replace function public.guide_recommended(p_places jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.feature_on(auth.uid(), 'guide_discovery') then public.guide_recommended_inside(p_places) else '[]'::jsonb end $$;

create or replace function public.audio_here(p_places jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  return case when public.feature_on(auth.uid(), 'audio') then public.audio_here_inside(p_places) else '[]'::jsonb end;
end;
$$;
-- The rule of the storage asks this one, so the files are closed too, also for who knows their name.
create or replace function public.audio_may_hear(p_file text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.feature_on(auth.uid(), 'audio')
    and exists (select 1 from public.audio_versions v where v.file = p_file and v.published_at <= now() and v.withdrawn_at is null and public.audio_open(v.fragment_id));
$$;

revoke all on function public.feature_on(uuid, text), public.open_guest_pass(text, text), public.guide_piece(uuid, uuid), public.guide_card(uuid, uuid), public.begin_ai_run(uuid, uuid, text, uuid, text, text), public.guide_tours_for(uuid, text, double precision, double precision), public.guide_tour_for(uuid, uuid), public.guide_here_for(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.app_flags(), public.guide_profile(uuid), public.guide_story(uuid), public.guide_area(text, text, double precision, double precision), public.guide_recommended(jsonb) from public;
grant execute on function public.app_flags(), public.guide_profile(uuid), public.guide_story(uuid), public.guide_area(text, text, double precision, double precision), public.guide_recommended(jsonb) to anon, authenticated;
revoke all on function public.audio_here(jsonb) from public, anon;
grant execute on function public.audio_here(jsonb) to authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.open_guest_pass(text, text), public.begin_ai_run(uuid, uuid, text, uuid, text, text), public.guide_tours_for(uuid, text, double precision, double precision), public.guide_tour_for(uuid, uuid), public.guide_here_for(uuid, jsonb) to service_role;
  end if;
end;
$$;
commit;
