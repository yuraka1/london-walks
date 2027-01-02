-- What admin.html asks: who may see which part of it, and the ages of stories and sounds. Asked for by the owner on 2 January 2027, docs/ADMIN_PAGE.md
-- The lists app_admins and age_reviewers stay closed, and nothing here can change them: they are written by hand in the project.
-- After 20270117100000_story_ages.sql. Safe to run again. Way back: rollback/20270118_admin_page.sql
begin;
create or replace function public.admin_me()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('admin', exists (select 1 from public.app_admins a where a.user_id = auth.uid()), 'reviewer', exists (select 1 from public.age_reviewers r where r.user_id = auth.uid()));
$$;

-- Everything that has an age, in one shape. A sound is one thing to hear, also when it stands in the work of a guide under titles of its own: its age counts for all of them.
-- seen is the print of exactly what the reviewer is shown. What was withdrawn, and a sound without a recording, needs no age.
create or replace function public.age_things()
returns table (kind text, id uuid, seen text, waits boolean, item jsonb, made timestamptz) language sql stable security definer set search_path = '' as $$
  with newest as (select distinct on (v.fragment_id) v.* from public.audio_versions v order by v.fragment_id, v.number desc),
  own as (select c.audio_id, jsonb_agg(c.title order by c.id) titles, bool_or(c.from_age is null or c.from_age is distinct from f.from_age) differs, bool_or(c.audience = 'adults') adults
      from public.guide_content c join public.audio_fragments f on f.id = c.audio_id where c.withdrawn_at is null group by c.audio_id),
  things as (
    select 'story' kind, c.id, c.from_age is null waits, c.created_at made, c.from_age, c.age_proposed, c.age_at,
        jsonb_build_object('title', c.title, 'body', c.body, 'audience', c.audience, 'topic', c.topic, 'lang', c.lang, 'place', p.name, 'city', p.city, 'by', k.name) words,
        jsonb_build_object('published', c.published_at is not null and c.published_at <= now(), 'closed', c.visibility <> 'public', 'seconds', c.seconds) more
      from public.guide_content c join public.guide_places p on p.id = c.place_id join public.creator_terms t on t.id = c.terms_id join public.creators k on k.id = t.creator_id
      where c.kind = 'story' and c.withdrawn_at is null
    union all
    select 'sound', f.id, f.from_age is null or coalesce(o.differs, false), f.created_at, f.from_age, f.age_proposed, f.age_at,
        jsonb_build_object('title', f.title, 'also', coalesce(o.titles, '[]'::jsonb), 'file', v.file, 'sha256', v.sha256, 'audience', case when o.adults then 'adults' else f.audience end, 'topic', f.topic, 'lang', f.lang, 'place', p.name, 'by', k.name),
        jsonb_build_object('published', v.published_at is not null and v.published_at <= now(), 'closed', not f.free and o.audio_id is null, 'seconds', v.seconds)
      from public.audio_fragments f join newest v on v.fragment_id = f.id and v.withdrawn_at is null join public.places p on p.osm = f.osm join public.creator_terms t on t.id = v.terms_id join public.creators k on k.id = t.creator_id
        left join own o on o.audio_id = f.id
  )
  select x.kind, x.id, encode(extensions.digest(x.words::text, 'sha256'), 'hex'), x.waits, x.words - 'sha256' || x.more || jsonb_build_object('age', x.from_age, 'proposed', x.age_proposed, 'at', x.age_at), x.made from things x;
$$;

-- For reviewers: what waits, the oldest first, and what was confirmed last.
create or replace function public.age_list()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.age_reviewers r where r.user_id = auth.uid()) then raise exception 'Only for reviewers' using errcode = '42501'; end if;
  return (with t as materialized (select * from public.age_things()) select jsonb_build_object(
    'waiting', (select count(*) from t where t.waits), 'checked', (select count(*) from t where not t.waits),
    'items', (select coalesce(jsonb_agg(x.one order by x.waits desc, x.n), '[]'::jsonb) from (
      select t.waits, row_number() over (partition by t.waits order by case when t.waits then t.made end, t.item ->> 'at' desc, t.id) n, t.item || jsonb_build_object('kind', t.kind, 'id', t.id, 'seen', t.seen, 'waits', t.waits) one from t) x where x.n <= 50)));
end;
$$;

-- p_age null takes the age back. p_seen: the print of what was on the screen. When the words or the recording are others by now, nothing is confirmed.
create or replace function public.age_confirm(p_kind text, p_id uuid, p_age integer, p_seen text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_who uuid := auth.uid();
begin
  if not exists (select 1 from public.age_reviewers r where r.user_id = v_who) then raise exception 'Only for reviewers' using errcode = '42501'; end if;
  if p_age is not null and p_age not in (0, 8, 13, 16, 18) then raise exception 'This is no age of the list' using errcode = '22023'; end if;
  if p_kind = 'story' then perform 1 from public.guide_content c where c.id = p_id for update;
  elsif p_kind = 'sound' then
    perform 1 from public.audio_fragments f where f.id = p_id for update; perform 1 from public.audio_versions v where v.fragment_id = p_id for share; perform 1 from public.guide_content c where c.audio_id = p_id order by c.id for update;
  end if;
  if not exists (select 1 from public.age_things() t where t.kind = p_kind and t.id = p_id and t.seen = p_seen) then raise exception 'It has changed since it was opened' using errcode = '40001'; end if;
  -- A change of what is published is never without a word: who and why go into guide_history.
  perform set_config('lw.who', v_who::text, true), set_config('lw.why', case when p_age is null then 'An age taken back on the admin page' else 'An age confirmed on the admin page' end, true);
  if p_kind = 'story' then update public.guide_content c set from_age = p_age, age_by = case when p_age is not null then v_who end where c.id = p_id;
  else
    update public.audio_fragments f set from_age = p_age, age_by = case when p_age is not null then v_who end where f.id = p_id;
    update public.guide_content c set from_age = p_age, age_by = case when p_age is not null then v_who end where c.audio_id = p_id and c.withdrawn_at is null;
  end if;
  perform set_config('lw.who', '', true), set_config('lw.why', '', true);
  return true;
end;
$$;

-- A reviewer hears every recording, also before it is published and where sound is switched off for everybody else.
create or replace function public.age_may_fetch()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.age_reviewers r where r.user_id = auth.uid());
$$;
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "audio: for a reviewer" on storage.objects;
    create policy "audio: for a reviewer" on storage.objects for select to authenticated
      using (bucket_id = 'audio' and regexp_replace(coalesce(current_setting('storage.operation', true), ''), '^storage\.', '') in ('object.get_authenticated', 'object.get_authenticated_info') and public.age_may_fetch());
  end if;
end;
$$;
revoke all on function public.admin_me(), public.age_things(), public.age_list(), public.age_confirm(text, uuid, integer, text), public.age_may_fetch() from public, anon, authenticated;
grant execute on function public.admin_me(), public.age_list(), public.age_confirm(text, uuid, integer, text), public.age_may_fetch() to authenticated;
commit;
