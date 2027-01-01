-- Takes the demonstration away. For the test project. Safe to run again.
begin;

-- 1. The demo places, prices and hours. Walks people have saved keep their stops: those are copies.
--    From then on the planner says that it does not know the city.
delete from public.demo_cities;

-- 2. The demo of earnings goes first, with its tables: it is only a demo, and it points at the guides.
drop function if exists public.demo_earnings(uuid), public.demo_close(date), public.demo_look(bigint, text, text, text, timestamptz), public.demo_event(jsonb), public.demo_count(bigint, boolean), public.demo_agree(jsonb), public.demo_makers(uuid, uuid, uuid);
drop view if exists public.demo_book;
drop table if exists public.demo_statement_entries, public.demo_statements, public.demo_checks, public.demo_entries, public.demo_events, public.demo_lines, public.demo_parties, public.demo_agreements, public.demo_guides, public.demo_settings;
drop function if exists public.demo_stays();

-- 2a. The demo tours and stories: only what belongs to the demo guides. Before the sound, because they stand at the same places.
create temporary table demo_terms as select id from public.creator_terms where terms = 'Demo guide terms';
-- What is published is not deleted, and access is not either. Only the demonstration is, here, with the guards off for a moment. The lines of guide_history stay.
alter table public.guide_access disable trigger user;
delete from public.guide_access a where a.tour_id in (select t.id from public.guide_tours t join demo_terms d on d.id = t.terms_id) or a.content_id in (select c.id from public.guide_content c join demo_terms d on d.id = c.terms_id)
  or a.place_id in (select p.id from public.guide_places p join public.creators c on c.id = p.creator_id where c.name in ('Demo guide', 'Demo storyteller', 'Demo local', 'Demo draft'));
alter table public.guide_access enable trigger user;
alter table public.guide_tour_parts disable trigger user;
alter table public.guide_tours disable trigger user;
alter table public.guide_places disable trigger user;
delete from public.guide_tour_parts p using public.guide_tours t, demo_terms d where p.tour_id = t.id and t.terms_id = d.id;
delete from public.guide_tours t using demo_terms d where t.terms_id = d.id;
alter table public.guide_tour_parts enable trigger user;
alter table public.guide_tours enable trigger user;
alter table public.guide_recommendations disable trigger guide_recommendation_stays;
delete from public.guide_recommendations r using demo_terms d where r.terms_id = d.id;
alter table public.guide_recommendations enable trigger guide_recommendation_stays;
alter table public.guide_content disable trigger guide_content_stays; -- published content cannot be deleted otherwise
delete from public.guide_content c using demo_terms d where c.terms_id = d.id;
alter table public.guide_content enable trigger guide_content_stays;
delete from public.guide_places p using public.creators c where c.id = p.creator_id and c.name in ('Demo guide', 'Demo storyteller', 'Demo local', 'Demo draft');
alter table public.guide_places enable trigger user;
delete from public.creator_terms t using demo_terms d where t.id = d.id;
delete from public.creators c where c.name in ('Demo guide', 'Demo storyteller', 'Demo local', 'Demo draft') and not exists (select 1 from public.creator_terms t where t.creator_id = c.id);
drop table demo_terms;

-- 2b. The demo sound: only what belongs to the demo creator. The files: Storage, bucket "audio", the folders named after the fragments.
create temporary table demo_sound as
  select v.fragment_id as id, f.osm from public.audio_versions v join public.creator_terms t on t.id = v.terms_id join public.audio_fragments f on f.id = v.fragment_id where t.terms = 'Demo terms';
alter table public.audio_versions disable trigger audio_version_stays; -- a published version cannot be deleted otherwise
delete from public.audio_versions v using public.creator_terms t where t.id = v.terms_id and t.terms = 'Demo terms';
alter table public.audio_versions enable trigger audio_version_stays;
delete from public.audio_fragments f using demo_sound d where f.id = d.id;
delete from public.creator_terms t where t.terms = 'Demo terms';
delete from public.creators c where c.name = 'Demo voice' and not exists (select 1 from public.creator_terms t where t.creator_id = c.id);
delete from public.places p where p.osm like 'N9000000000____' and not exists (select 1 from public.audio_fragments f where f.osm = p.osm);
drop table demo_sound;

-- 3. Passes of guests, and what the planner has counted.
delete from public.guest_passes;
delete from public.planner_uses;
delete from public.ai_runs where guest_id is not null;

-- 4. Accounts made for the trial, with their families and walks. Nobody else's.
--    A family goes only when nobody but trial accounts is in it.
create temporary table trial_people as select u.id from auth.users u where u.email like '%@trial.anywalks.test';
delete from public.families f where exists (select 1 from public.family_members m join trial_people p on p.id = m.user_id where m.family_id = f.id)
  and not exists (select 1 from public.family_members m where m.family_id = f.id and m.user_id not in (select id from trial_people));
delete from auth.users u using trial_people p where u.id = p.id;
delete from public.trial_accounts where user_id is null;
drop table trial_people;
commit;
