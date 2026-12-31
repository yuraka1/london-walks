-- The way back from 20270107100000_feature_flags.sql: the doors go, the functions get their names again. After 20270108_admin_switch.sql, before those of the guides, the audio and the AI.
-- After it everything is open to everybody that the functions themselves allow, so first take away the page that shows it. The settings stay; nobody reads them.
begin;
do $$ begin if to_regclass('public.app_admins') is not null then raise exception 'First run rollback/20270108_admin_switch.sql'; end if; end; $$;
do $$
declare v record;
begin
  for v in select * from (values
    ('open_guest_pass', 'text,text', ''), ('begin_ai_run', 'uuid,uuid,text,uuid,text,text', ''), ('guide_piece', 'uuid,uuid', ''), ('guide_card', 'uuid,uuid', ''), ('guide_tours_for', 'uuid,text,double precision,double precision', ''), ('guide_tour_for', 'uuid,uuid', ''), ('guide_here_for', 'uuid,jsonb', ''),
    ('guide_profile', 'uuid', 'anon, authenticated'), ('guide_story', 'uuid', 'anon, authenticated'), ('guide_area', 'text,text,double precision,double precision', 'anon, authenticated'), ('guide_recommended', 'jsonb', 'anon, authenticated'), ('audio_here', 'jsonb', 'authenticated')) x(name, args, who)
  loop
    if to_regprocedure(format('public.%s(%s)', v.name || '_inside', v.args)) is null then continue; end if;
    execute format('drop function public.%I(%s)', v.name, v.args);
    execute format('alter function public.%I(%s) rename to %I', v.name || '_inside', v.args, v.name);
    if v.who <> '' then execute format('grant execute on function public.%I(%s) to %s', v.name, v.args, v.who); end if;
  end loop;
end;
$$;
create or replace function public.audio_may_hear(p_file text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.audio_versions v where v.file = p_file and v.published_at <= now() and v.withdrawn_at is null and public.audio_open(v.fragment_id));
$$;
-- The switch of the old way with ChatGPT, as in 20270104100000_ai_tasks.sql.
create or replace function public.app_flags()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('legacy_manual_ai', jsonb_build_object('see', x.see, 'on', x.see and f.flag -> 'on' = 'true'::jsonb))
  from (select coalesce((select s.data -> 'legacy_manual_ai' from public.planner_settings s), '{}'::jsonb) flag) f,
    lateral (select coalesce(f.flag ->> 'who' = 'everyone' or f.flag ->> 'who' = 'testers' and exists (select 1 from public.app_testers t where t.user_id = auth.uid()), false) see) x;
$$;
drop function if exists public.feature_on(uuid, text);
commit;
