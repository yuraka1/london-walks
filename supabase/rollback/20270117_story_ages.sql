-- The way back from 20270117100000_story_ages.sql. Before it: unrated stories that were made for children go to every child with a link, and unrated ones for everybody from 13.
-- Confirmed ages stay as they are; who confirmed them, when, and what authors proposed is deleted, and so is the list of reviewers.
begin;
drop trigger if exists age_of_sound on public.audio_versions;
drop trigger if exists age_confirmed on public.guide_content;
drop trigger if exists age_confirmed on public.audio_fragments;
drop function if exists public.age_confirmed(), public.age_of_sound();
create or replace function public.guide_content_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'Published content is not deleted. Withdraw it'; end if;
  if old.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at
     or (to_jsonb(new) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard' - 'from_age') is distinct from (to_jsonb(old) - 'withdrawn_at' - 'visibility' - 'topic' - 'heard' - 'from_age') then
    raise exception 'Published content is not changed. Make a new one';
  end if;
  if (new.topic, new.heard, new.from_age) is distinct from (old.topic, old.heard, old.from_age) or public.guide_opens(old.visibility, new.visibility) then perform public.guide_word('A change of what is published'); end if;
  return new;
end;
$$;
create or replace function public.child_may_hear(p_group text, p_audience text, p_from smallint)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_audience in ('children', 'general') and case p_group
    when 'under8' then case when p_from is null then p_audience = 'children' else p_from = 0 end
    when '8to12' then case when p_from is null then p_audience = 'children' else p_from <= 8 end
    when '13to17' then coalesce(p_from, 0) <= 13 else false end, false);
$$;
alter table public.guide_content drop column if exists age_proposed, drop column if exists age_by, drop column if exists age_at;
alter table public.audio_fragments drop column if exists age_proposed, drop column if exists age_by, drop column if exists age_at;
drop table if exists public.age_reviewers;
commit;
