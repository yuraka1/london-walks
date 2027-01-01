-- The way back from 20270116100000_child_links.sql. What is kept about children goes with it: names, age groups, links, ideas. Nothing else is deleted.
-- To only stop it, empty the value of child_links in app_settings: then no link opens, and nothing is lost.
begin;
do $$ begin if to_regclass('storage.objects') is not null then drop policy if exists "audio: for a child with a link" on storage.objects; end if; end; $$;
drop function if exists public.add_child(uuid, text, text), public.new_child_link(uuid), public.set_child_age(uuid, text), public.remove_child(uuid), public.open_child_link(text, uuid), public.add_child_idea(text, text),
  public.drop_child_idea(text, uuid), public.child_may_fetch(text), public.child_stories(uuid, text, text, double precision, double precision), public.child_audio_open(text, uuid), public.child_base(text), public.child_of(text), public.child_hash(text), public.child_token();
delete from public.family_ideas where child_id is not null;
alter table public.family_ideas drop constraint if exists family_ideas_from_one;
alter table public.family_ideas drop column if exists child_id;
alter table public.family_ideas alter column proposed_by set not null;
drop table if exists public.child_links;
create or replace function public.guide_content_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'Published content is not deleted. Withdraw it'; end if;
  if old.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at
     or (to_jsonb(new) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard') is distinct from (to_jsonb(old) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard') then
    raise exception 'Published content is not changed. Make a new one';
  end if;
  if (new.topic, new.heard) is distinct from (old.topic, old.heard) or public.guide_opens(old.visibility, new.visibility) then perform public.guide_word('A change of what is published'); end if;
  return new;
end;
$$;
alter table public.guide_content drop column if exists from_age;
alter table public.audio_fragments drop column if exists from_age;
drop function if exists public.child_may_hear(text, text, smallint);
delete from public.app_settings where key in ('child_links', 'child_links.countries');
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
