-- From what age a story is: the author proposes, a reviewer of Any Walks confirms, and a link of a child shows nothing else. Decided by the owner on 1 January 2027, docs/CHILD_LINKS.md
-- The list of reviewers is empty. Until somebody is in it nothing can be confirmed, so no story goes to a child.
-- After 20270116100000_child_links.sql, and again after it whenever that one is run again: it holds the older, wider rule. Safe to run again. Way back: rollback/20270117_story_ages.sql
--   insert into public.age_reviewers(user_id) values ('<number of the account>');
--   update public.guide_content set from_age = 8, age_by = '<number of the account>' where id = '…';   -- of something published: first guide_as, as with every change of it
begin;
create table if not exists public.age_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.age_reviewers enable row level security;
revoke all on public.age_reviewers from public, anon, authenticated;

-- from_age is the confirmed age. Who confirmed it is a number only, not a key: what was confirmed stays so when the reviewer goes.
alter table public.guide_content add column if not exists age_proposed smallint check (age_proposed in (0, 8, 13, 16, 18)), add column if not exists age_by uuid, add column if not exists age_at timestamptz;
alter table public.audio_fragments add column if not exists age_proposed smallint check (age_proposed in (0, 8, 13, 16, 18)), add column if not exists age_by uuid, add column if not exists age_at timestamptz;
create or replace function public.guide_content_stays()
returns trigger language plpgsql set search_path = '' as $$
declare v_may text[] := array['withdrawn_at', 'visibility', 'topic', 'heard', 'from_age', 'age_proposed', 'age_by', 'age_at'];
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'Published content is not deleted. Withdraw it'; end if;
  if old.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at or (to_jsonb(new) - v_may) is distinct from (to_jsonb(old) - v_may) then
    raise exception 'Published content is not changed. Make a new one';
  end if;
  if (new.topic, new.heard, new.from_age, new.age_proposed, new.age_by) is distinct from (old.topic, old.heard, old.from_age, old.age_proposed, old.age_by) or public.guide_opens(old.visibility, new.visibility) then perform public.guide_word('A change of what is published'); end if;
  return new;
end;
$$;
-- An age that stood there before nobody has confirmed: it becomes a proposal. Of something published that is a change, and is said as one.
do $$
begin
  if exists (select 1 from public.guide_content where from_age is not null and age_by is null) or exists (select 1 from public.audio_fragments where from_age is not null and age_by is null) then
    perform set_config('lw.who', '00000000-0000-0000-0000-000000000000', true), set_config('lw.why', 'An age nobody has confirmed is a proposal (20270117100000_story_ages.sql)', true);
    update public.guide_content set age_proposed = coalesce(age_proposed, from_age), from_age = null where from_age is not null and age_by is null;
    update public.audio_fragments set age_proposed = coalesce(age_proposed, from_age), from_age = null where from_age is not null and age_by is null;
    perform set_config('lw.who', '', true), set_config('lw.why', '', true);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'guide_content_age_by_one') then
    alter table public.guide_content add constraint guide_content_age_by_one check (num_nonnulls(from_age, age_by, age_at) in (0, 3));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'audio_fragments_age_by_one') then
    alter table public.audio_fragments add constraint audio_fragments_age_by_one check (num_nonnulls(from_age, age_by, age_at) in (0, 3));
  end if;
end;
$$;

-- Confirmed by somebody of the list, for exactly these words: when they change, the age has to be confirmed again.
create or replace function public.age_confirmed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_words text[] := array['title', 'body', 'audio_id', 'audience', 'lang', 'topic', 'osm'];
begin
  if tg_op = 'UPDATE' and (new.from_age, new.age_by) is not distinct from (old.from_age, old.age_by) then
    new.age_at := old.age_at;
    if (select jsonb_object_agg(k, to_jsonb(new) -> k) is distinct from jsonb_object_agg(k, to_jsonb(old) -> k) from unnest(v_words) k) then new.from_age := null; end if;
  elsif new.from_age is not null then
    if not exists (select 1 from public.age_reviewers r where r.user_id = new.age_by) then raise exception 'An age is confirmed by somebody of the list age_reviewers. Until then write it into age_proposed'; end if;
    new.age_at := now();
  end if;
  if new.from_age is null then new.age_by := null; new.age_at := null; end if;
  return new;
end;
$$;
drop trigger if exists age_confirmed on public.guide_content;
create trigger age_confirmed before insert or update on public.guide_content for each row execute function public.age_confirmed();
drop trigger if exists age_confirmed on public.audio_fragments;
create trigger age_confirmed before insert or update on public.audio_fragments for each row execute function public.age_confirmed();
-- Another recording is something else to hear: its age has to be confirmed again.
create or replace function public.age_of_sound()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.audio_fragments f set from_age = null where f.id = new.fragment_id and f.from_age is not null;
  return null;
end;
$$;
drop trigger if exists age_of_sound on public.audio_versions;
create trigger age_of_sound after insert or update of file, sha256, fragment_id on public.audio_versions for each row execute function public.age_of_sound();

-- No confirmed age: to no child, also when it was made for children.
create or replace function public.child_may_hear(p_group text, p_audience text, p_from smallint)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_audience in ('children', 'general') and p_from <= case p_group when 'under8' then 0 when '8to12' then 8 when '13to17' then 13 end, false);
$$;
revoke all on function public.age_confirmed(), public.age_of_sound(), public.guide_content_stays(), public.child_may_hear(text, text, smallint) from public, anon, authenticated;
commit;
