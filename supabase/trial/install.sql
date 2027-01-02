-- Sets up an EMPTY test project from the files of one commit. Paste it into the SQL editor of the test project. NEVER in the live one:
-- schema.sql begins from nothing. The check at the top stops when there is already a table.
-- Put the full number of the commit into v_commit. The tables are the same as those of the app; what is not for people yet is
-- closed by a switch (docs/FEATURE_FLAGS.md). Left out on purpose: the clock of the reminders, because its address is the one of the live project. docs/TRIAL.md
create extension if not exists http with schema extensions;
do $install$
declare
  v_commit text := 'fa8c5b9a1be287923a82f61b427023a0835c9e15';
  v_file text;
  v_answer extensions.http_response;
  v_sql text;
begin
  if exists (select 1 from pg_tables where schemaname = 'public') then raise exception 'This project is not empty. Nothing was changed'; end if;
  if v_commit !~ '^[0-9a-f]{40}$' then raise exception 'Write the full number of the commit'; end if;
  foreach v_file in array array[
    'schema.sql',
    'family-collaboration.sql',
    'fix-family-membership-check.sql',
    'fix-route-insert-rls.sql',
    'fix-routes-rls-recursion.sql',
    'migrations/20261226140645_p0_p1_reliability.sql',
    'migrations/20261226140729_p0_p1_reliability_followup.sql',
    'migrations/20261226140810_p0_p1_visit_ownership.sql',
    'migrations/20261226140903_p0_p1_route_access_policy.sql',
    'migrations/20261226150829_places_search_limits.sql',
    'migrations/20261226161716_stop_skip_status.sql',
    'migrations/20261226165813_stop_set_time.sql',
    'migrations/20261226211826_family_remove_people.sql',
    'migrations/20261226221604_idea_reply.sql',
    'migrations/20261226233732_family_ideas.sql',
    'migrations/20261226234323_share_walk.sql',
    'migrations/20261227003900_trips_and_crews.sql',
    'migrations/20261227214733_trip_wishes.sql',
    'migrations/20261227224531_trip_plan.sql',
    'migrations/20261227235713_split_and_meet.sql',
    'migrations/20261228004300_push.sql',
    'migrations/20261228113053_route_guides.sql',
    'migrations/20261228134811_trip_guides.sql',
    'migrations/20261228152129_place_kind.sql',
    'migrations/20261228212146_leave_reminder.sql',
    'migrations/20261229100000_known_places.sql',
    'migrations/20261229140000_usual_visit.sql',
    'migrations/20261230090000_walk_tickets.sql',
    'migrations/20261230120000_crew_people.sql',
    'migrations/20261230142436_place_guides.sql',
    'migrations/20261230200000_trip_ends.sql',
    'migrations/20261231100000_links_expire.sql',
    'migrations/20261231110000_least_access.sql',
    'migrations/20261231120000_search_limit_per_person.sql',
    'migrations/20261231130000_ai_runs.sql',
    'migrations/20270101100000_trip_place_and_captain.sql',
    'migrations/20270101110000_trip_invites.sql',
    'migrations/20270102100000_audio_fragments.sql',
    'migrations/20270103100000_guest_planner.sql',
    'migrations/20270104100000_ai_tasks.sql',
    'migrations/20270105100000_guide_content.sql',
    'migrations/20270106100000_guide_profiles.sql',
    'migrations/20270107100000_feature_flags.sql',
    'migrations/20270108100000_admin_switch.sql',
    'migrations/20270109100000_counting.sql',
    'migrations/20270110100000_experiments.sql',
    'migrations/20270111100000_settings.sql',
    'migrations/20270112100000_place_ticket.sql',
    'migrations/20270113100000_switch_card.sql',
    'migrations/20270114100000_closed_places.sql',
    'migrations/20270115100000_audio_download.sql',
    'migrations/20270116100000_child_links.sql',
    'migrations/20270117100000_story_ages.sql',
    'migrations/20270118100000_admin_page.sql',
    'trial/schema.sql',
    'trial/seed.sql',
    'trial/audio.sql',
    'trial/tours.sql',
    'trial/guides.sql',
    'trial/earnings.sql',
    'trial/earnings-demo.sql'
  ] loop
    v_answer := extensions.http_get('https://raw.githubusercontent.com/yuraka1/london-walks/' || v_commit || '/supabase/' || v_file);
    if v_answer.status <> 200 then raise exception '% could not be read: %', v_file, v_answer.status; end if;
    -- All files together are one transaction here, so their own begin and commit go.
    v_sql := regexp_replace(v_answer.content, '^(begin;|commit;|\\.*)\s*$', '', 'gin');
    begin
      execute v_sql;
    exception when others then raise exception '%: % (%)', v_file, sqlerrm, sqlstate;
    end;
    if v_file like '%leave_reminder.sql' and to_regclass('cron.job') is not null then
      perform cron.unschedule(jobid) from cron.job where jobname = 'leave-reminders'; -- in the same transaction, so it never runs
    end if;
    if v_file = 'fix-routes-rls-recursion.sql' then
      alter table public.route_stops add column if not exists priority text not null default 'desired';
    end if;
  end loop;
  if to_regclass('cron.job') is not null then
    if exists (select 1 from cron.job where command ~ 'https?://') then raise exception 'A job here speaks to another address'; end if;
  end if;
end;
$install$;
drop extension http;
select count(*) as tables from pg_tables where schemaname = 'public';
