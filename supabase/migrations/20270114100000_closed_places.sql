-- What is not open for everybody stays closed, wherever it goes, and what is published or given leaves a trace.
-- The findings S1 to S7 of the audit, decided in docs/QUESTIONS.md (Q6, Q9). How it works: docs/CLOSED_CONTENT.md. The test that shows each of them
-- in the database of before and not in this one: tests/closed.mjs. Runs after 20270113100000_switch_card.sql, and may be run again.
-- It adds and never takes away: no row is deleted. Only links that are out already lose the places that are not for everybody.

-- ============ 1. Who did it, and why ============
-- One line for everything that happens to published work: what it was, what it is, who and why. Lines are only ever added.
create table if not exists public.guide_history (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who uuid, -- an account. Not a key on purpose: the line stays when the account goes. Empty: nobody was named
  why text,
  what text not null,
  row_id uuid not null, -- of a part: the tour it belongs to, so that the tour has one row of versions
  version integer not null,
  done text not null check (done in ('published', 'corrected', 'opened', 'closed', 'withdrawn', 'erased')),
  before jsonb,
  after jsonb,
  unique (row_id, version)
);
alter table public.guide_history enable row level security;
revoke all on public.guide_history from public, anon, authenticated;

create or replace function public.guide_kept()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '% is kept. Nothing in it is changed, deleted or emptied', tg_table_name;
end;
$$;
drop trigger if exists guide_kept on public.guide_history;
create trigger guide_kept before update or delete on public.guide_history for each row execute function public.guide_kept();
drop trigger if exists guide_not_emptied on public.guide_history;
create trigger guide_not_emptied before truncate on public.guide_history for each statement execute function public.guide_kept();
drop trigger if exists guide_not_emptied on public.guide_access;
create trigger guide_not_emptied before truncate on public.guide_access for each statement execute function public.guide_kept();
drop trigger if exists guide_not_emptied on public.guide_places;
create trigger guide_not_emptied before truncate on public.guide_places for each statement execute function public.guide_kept();
drop trigger if exists guide_not_emptied on public.guide_tours;
create trigger guide_not_emptied before truncate on public.guide_tours for each statement execute function public.guide_kept();
drop trigger if exists guide_not_emptied on public.guide_tour_parts;
create trigger guide_not_emptied before truncate on public.guide_tour_parts for each statement execute function public.guide_kept();
drop trigger if exists guide_not_emptied on public.guide_content;
create trigger guide_not_emptied before truncate on public.guide_content for each statement execute function public.guide_kept();
drop trigger if exists guide_not_emptied on public.guide_recommendations;
create trigger guide_not_emptied before truncate on public.guide_recommendations for each statement execute function public.guide_kept();

-- Said first in the same transaction by whoever works in the database:
--   begin; select guide_as('<account of the administrator>', 'The street has new numbers'); update guide_places set ...; commit;
-- It ends with the transaction. No role of the app may call it.
create or replace function public.guide_as(p_who uuid, p_why text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = p_who) then raise exception 'Only an administrator of the list app_admins can speak for the project'; end if;
  if btrim(coalesce(p_why, '')) = '' then raise exception 'Say the reason'; end if;
  perform set_config('lw.who', p_who::text, true), set_config('lw.why', left(btrim(p_why), 300), true);
end;
$$;
create or replace function public.guide_who()
returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(current_setting('lw.who', true), '')::uuid, auth.uid());
$$;
create or replace function public.guide_word(p_what text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if nullif(current_setting('lw.who', true), '') is null or nullif(current_setting('lw.why', true), '') is null then
    raise exception '% is not done without a word. Say who and why with guide_as in the same transaction', p_what;
  end if;
end;
$$;
create or replace function public.guide_note(p_what text, p_row uuid, p_done text, p_before jsonb, p_after jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('guide_history'), hashtext(p_row::text));
  insert into public.guide_history(who, why, what, row_id, version, done, before, after)
  values (public.guide_who(), nullif(current_setting('lw.why', true), ''), p_what, p_row, (select coalesce(max(h.version), 0) + 1 from public.guide_history h where h.row_id = p_row), p_done, p_before, p_after);
end;
$$;

-- ============ 2. S5: who may see it is said, never guessed ============
-- 'unset': nobody has said it yet. It cannot be published like that.
do $$
begin
  alter table public.guide_places alter column visibility set default 'unset';
  alter table public.guide_content alter column visibility set default 'unset';
  alter table public.guide_tours alter column visibility set default 'unset';
  alter table public.guide_places drop constraint if exists guide_places_visibility_check, drop constraint if exists guide_places_say_who_may_see;
  alter table public.guide_content drop constraint if exists guide_content_visibility_check, drop constraint if exists guide_content_say_who_may_see;
  alter table public.guide_tours drop constraint if exists guide_tours_visibility_check, drop constraint if exists guide_tours_say_who_may_see;
  alter table public.guide_places add constraint guide_places_visibility_check check (visibility in ('unset', 'public', 'exclusive', 'premium')), add constraint guide_places_say_who_may_see check (visibility <> 'unset' or published_at is null);
  alter table public.guide_content add constraint guide_content_visibility_check check (visibility in ('unset', 'public', 'exclusive', 'premium')), add constraint guide_content_say_who_may_see check (visibility <> 'unset' or published_at is null);
  alter table public.guide_tours add constraint guide_tours_visibility_check check (visibility in ('unset', 'public', 'exclusive', 'premium')), add constraint guide_tours_say_who_may_see check (visibility <> 'unset' or published_at is null);
end;
$$;

-- ============ 3. S4: what is published is corrected with a word, never in silence ============
-- Closing something or taking it back is always possible at once. Opening it to more people is not.
create or replace function public.guide_opens(p_old text, p_new text)
returns boolean language sql immutable set search_path = '' as $$
  select array_position(array['public', 'premium', 'exclusive', 'unset'], p_new) < array_position(array['public', 'premium', 'exclusive', 'unset'], p_old);
$$;
create or replace function public.guide_published_stays()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_old jsonb := to_jsonb(old); v_new jsonb; v_key text;
begin
  if old.published_at is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'What is published is not deleted. Withdraw it'; end if;
  v_new := to_jsonb(new);
  foreach v_key in array array['id', 'published_at', 'terms_id', 'creator_id'] loop
    if v_old->v_key is distinct from v_new->v_key then raise exception '% of what is published does not change', v_key; end if;
  end loop;
  if old.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at then raise exception 'What is withdrawn stays withdrawn'; end if;
  if (v_new - 'withdrawn_at' - 'visibility') is distinct from (v_old - 'withdrawn_at' - 'visibility') or public.guide_opens(old.visibility, new.visibility) then perform public.guide_word('A change of what is published'); end if;
  return new;
end;
$$;
drop trigger if exists guide_published_stays on public.guide_places;
create trigger guide_published_stays before update or delete on public.guide_places for each row execute function public.guide_published_stays();
drop trigger if exists guide_published_stays on public.guide_tours;
create trigger guide_published_stays before update or delete on public.guide_tours for each row execute function public.guide_published_stays();

-- The words of a story never change: a new text is a new story. Who may see it, its topic and how it is heard may, and now only with a word.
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

-- After it has happened, so that a seed that changes nothing may run again.
create or replace function public.guide_part_noted()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end; v_tour uuid;
begin
  if v_old is not distinct from v_new then return null; end if;
  for v_tour in select distinct x.id::uuid from (values (v_old->>'tour_id'), (v_new->>'tour_id')) x(id) join public.guide_tours t on t.id::text = x.id and t.published_at is not null loop
    perform public.guide_word('A change of a published tour');
    perform public.guide_note('guide_tour_parts', v_tour, 'corrected', v_old, v_new);
  end loop;
  return null;
end;
$$;
drop trigger if exists guide_part_noted on public.guide_tour_parts;
create trigger guide_part_noted after insert or update or delete on public.guide_tour_parts for each row execute function public.guide_part_noted();

create or replace function public.guide_noted()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) - 'body' end; v_new jsonb := to_jsonb(new) - 'body';
begin
  if v_new->>'published_at' is null or v_old is not distinct from v_new then return null; end if;
  perform public.guide_note(tg_table_name, (v_new->>'id')::uuid, case when v_old->>'published_at' is null then 'published' when v_old->>'withdrawn_at' is null and v_new->>'withdrawn_at' is not null then 'withdrawn'
    when v_old->>'visibility' is distinct from v_new->>'visibility' then case when public.guide_opens(v_old->>'visibility', v_new->>'visibility') then 'opened' else 'closed' end else 'corrected' end, v_old, v_new);
  return null;
end;
$$;
drop trigger if exists guide_noted on public.guide_places;
create trigger guide_noted after insert or update on public.guide_places for each row execute function public.guide_noted();
drop trigger if exists guide_noted on public.guide_tours;
create trigger guide_noted after insert or update on public.guide_tours for each row execute function public.guide_noted();
drop trigger if exists guide_noted on public.guide_content;
create trigger guide_noted after insert or update on public.guide_content for each row execute function public.guide_noted();
drop trigger if exists guide_noted on public.guide_recommendations;
create trigger guide_noted after insert or update on public.guide_recommendations for each row execute function public.guide_noted();
drop trigger if exists guide_noted on public.audio_versions;
create trigger guide_noted after insert or update on public.audio_versions for each row execute function public.guide_noted();

-- Nothing is published before the day its terms begin.
create or replace function public.guide_terms_hold()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.published_at < (select t.accepted_at from public.creator_terms t where t.id = new.terms_id) then raise exception 'The terms of this work begin later than it is published'; end if;
  return new;
end;
$$;
drop trigger if exists guide_terms_hold on public.guide_content;
create trigger guide_terms_hold before insert or update of published_at, terms_id on public.guide_content for each row execute function public.guide_terms_hold();
drop trigger if exists guide_terms_hold on public.guide_tours;
create trigger guide_terms_hold before insert or update of published_at, terms_id on public.guide_tours for each row execute function public.guide_terms_hold();
drop trigger if exists guide_terms_hold on public.guide_recommendations;
create trigger guide_terms_hold before insert or update of published_at, terms_id on public.guide_recommendations for each row execute function public.guide_terms_hold();
drop trigger if exists guide_terms_hold on public.audio_versions;
create trigger guide_terms_hold before insert or update of published_at, terms_id on public.audio_versions for each row execute function public.guide_terms_hold();

-- ============ 4. S6: who gave what to whom, and who took it back ============
-- Rows from before this day have no giver: it was not written down then.
alter table public.guide_access
  add column if not exists given_by uuid, add column if not exists given_at timestamptz,
  add column if not exists revoked_by uuid, add column if not exists revoked_at timestamptz, add column if not exists revoked_why text;
alter table public.guide_access drop constraint if exists guide_access_tour_id_fkey, drop constraint if exists guide_access_content_id_fkey, drop constraint if exists guide_access_place_id_fkey;
alter table public.guide_access add constraint guide_access_tour_id_fkey foreign key (tour_id) references public.guide_tours(id) on delete restrict,
  add constraint guide_access_content_id_fkey foreign key (content_id) references public.guide_content(id) on delete restrict,
  add constraint guide_access_place_id_fkey foreign key (place_id) references public.guide_places(id) on delete restrict;

create or replace function public.guide_access_stays()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    -- Only together with the account or the family. What was given, by whom and until when stays in the history, without the person.
    if old.user_id is not null and not exists (select 1 from auth.users u where u.id = old.user_id) or old.family_id is not null and not exists (select 1 from public.families f where f.id = old.family_id) then
      perform public.guide_note('guide_access', old.id, 'erased', to_jsonb(old) - 'user_id' - 'family_id', null);
      return old;
    end if;
    raise exception 'Access is taken back with revoked_at, not deleted';
  end if;
  if tg_op = 'INSERT' then
    new.given_by := coalesce(new.given_by, public.guide_who());
    if new.given_by is null then raise exception 'Say who gives it, with guide_as'; end if;
    if not exists (select 1 from public.app_admins a where a.user_id = new.given_by) then raise exception 'Only an administrator gives access'; end if;
    new.given_at := now();
    new.revoked_at := null; new.revoked_by := null; new.revoked_why := null;
    return new;
  end if;
  if (to_jsonb(new) - 'revoked_at' - 'revoked_by' - 'revoked_why') is distinct from (to_jsonb(old) - 'revoked_at' - 'revoked_by' - 'revoked_why') then raise exception 'Access that was given does not change. Take it back and give it anew'; end if;
  if old.revoked_at is not null and new is distinct from old then raise exception 'What was taken back stays taken back. Give it anew'; end if;
  if new.revoked_at is null then
    if (new.revoked_by, new.revoked_why) is distinct from (old.revoked_by, old.revoked_why) then raise exception 'It is not taken back'; end if;
    return new;
  end if;
  if old.revoked_at is null then
    new.revoked_by := coalesce(new.revoked_by, public.guide_who());
    if new.revoked_by is null then raise exception 'Say who takes it back, with guide_as'; end if;
    if not exists (select 1 from public.app_admins a where a.user_id = new.revoked_by) then raise exception 'Only an administrator takes access back'; end if;
    new.revoked_at := now();
    new.revoked_why := coalesce(new.revoked_why, nullif(current_setting('lw.why', true), ''));
  end if;
  return new;
end;
$$;
drop trigger if exists guide_access_stays on public.guide_access;
create trigger guide_access_stays before insert or update or delete on public.guide_access for each row execute function public.guide_access_stays();

create or replace function public.guide_may(p_user uuid, p_visibility text, p_tour uuid, p_content uuid, p_place uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_visibility = 'public' or p_user is not null and exists (
    select 1 from public.guide_access a
    where (a.user_id = p_user or exists (select 1 from public.family_members m where m.family_id = a.family_id and m.user_id = p_user))
      and a.revoked_at is null and a.starts_at <= now() and (a.ends_at is null or a.ends_at > now())
      and (a.tour_id = p_tour or a.content_id = p_content or a.place_id = p_place
        or a.tour_id is not null and p_tour is null and exists (select 1 from public.guide_tour_parts t where t.tour_id = a.tour_id and (t.content_id = p_content or t.place_id = p_place))));
$$;

-- ============ 5. S3: sound follows its content ============
-- Sound is heard while content that is published, not withdrawn and open to the person names it. Sound no content names is closed, until somebody says that it is free.
alter table public.audio_fragments add column if not exists free boolean not null default false;
create or replace function public.audio_open(p_fragment uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.guide_content c where c.audio_id = p_fragment)
    then coalesce((select bool_and(public.guide_may(auth.uid(), c.visibility, null, c.id, null)) from public.guide_content c where c.audio_id = p_fragment and c.published_at <= now() and c.withdrawn_at is null), false)
    else coalesce((select f.free from public.audio_fragments f where f.id = p_fragment), false) end;
$$;
create or replace function public.audio_free_noted()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.guide_note('audio_fragments', new.id, case when new.free then 'opened' else 'closed' end, to_jsonb(old), to_jsonb(new));
  return null;
end;
$$;
drop trigger if exists audio_free_noted on public.audio_fragments;
create trigger audio_free_noted after update of free on public.audio_fragments for each row when (old.free is distinct from new.free) execute function public.audio_free_noted();
-- The files: only a download, which asks every time. An address that is signed once works until its time is over, and whoever asks for it chooses the time,
-- so sound that was taken back could still be fetched with it. Lists are not handed out either.
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "audio: published only" on storage.objects;
    create policy "audio: published only" on storage.objects for select to authenticated
      using (bucket_id = 'audio' and regexp_replace(coalesce(current_setting('storage.operation', true), ''), '^storage\.', '') = 'object.get_authenticated' and public.audio_may_hear(name));
  end if;
end;
$$;

-- ============ 6. S7: an open tour does not speak of what is closed ============
-- Exclusive: nothing at all. Premium: what the neutral notice says, the title and the length.
create or replace function public.guide_piece_inside(p_user uuid, p_content uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when not m.may then jsonb_build_object('kind', c.kind, 'title', c.title, 'seconds', case when c.kind = 'audio' then v.seconds else c.seconds end, 'visibility', c.visibility, 'locked', true)
    else jsonb_build_object('id', c.id, 'kind', c.kind, 'title', c.title, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'lang', c.lang, 'audience', c.audience, 'topic', c.topic, 'heard', c.heard,
      'seconds', case when c.kind = 'audio' then v.seconds else c.seconds end, 'visibility', c.visibility, 'locked', false)
    || case when c.kind = 'story' then jsonb_build_object('body', c.body) else jsonb_build_object('audio', c.audio_id, 'version', v.id, 'file', v.file) end end
  from public.guide_content c join public.creator_terms t on t.id = c.terms_id join public.creators k on k.id = t.creator_id
    left join lateral (select x.* from public.audio_versions x where x.fragment_id = c.audio_id and x.published_at <= now() order by x.number desc limit 1) v on true,
    lateral (select public.guide_may(p_user, c.visibility, null, c.id, null) may) m
  where c.id = p_content and c.published_at <= now() and c.withdrawn_at is null and (c.kind = 'story' or v.id is not null and v.withdrawn_at is null) and (m.may or c.visibility = 'premium');
$$;

-- The parts of a tour as this person may know them, counted anew so that no gap shows where something is. A stop whose story is closed is a stop without one.
create or replace function public.guide_parts_seen(p_user uuid, p_tour uuid)
returns table(n integer, needed boolean, visit integer, place_id uuid, content_id uuid, piece jsonb, card jsonb, rec jsonb) language sql stable security definer set search_path = '' as $$
  with told as (
    select p.n, p.needed, coalesce(p.visit_minutes, g.visit_minutes) visit, p.place_id, p.content_id, p.inner_tour, p.rec_id, t.kind,
        case when p.content_id is not null then public.guide_piece(p_user, p.content_id) end piece, case when p.inner_tour is not null then public.guide_card(p_user, p.inner_tour) end card,
        case when p.rec_id is not null then public.guide_rec(p_user, p.rec_id) end rec
      from public.guide_tour_parts p join public.guide_tours t on t.id = p.tour_id left join public.guide_places g on g.id = p.place_id
      where p.tour_id = p_tour and (p.place_id is null or g.published_at <= now() and g.withdrawn_at is null and public.guide_may(p_user, g.visibility, null, null, g.id))
  ), kept as (
    select w.* from told w where case when w.inner_tour is not null then w.card is not null when w.rec_id is not null then w.rec is not null when w.content_id is null or w.piece is not null then true
      else w.kind in ('tour', 'route') and not exists (select 1 from told o where o.place_id = w.place_id and o.n <> w.n and (o.piece is not null or o.content_id is null or o.n < w.n)) end)
  select (row_number() over (order by k.n))::integer, k.needed, k.visit, k.place_id, case when k.piece is not null then k.content_id end, k.piece, k.card, k.rec from kept k;
$$;

create or replace function public.guide_card_inside(p_user uuid, p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when m.may then (
      with s as materialized (select * from public.guide_parts_seen(p_user, t.id))
      select case when count(*) > 0 then jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'about', t.about, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'city', t.city, 'lang', t.lang, 'visibility', t.visibility, 'locked', false,
        'places', count(distinct s.place_id), 'items', count(*),
        'visitMinutes', (select coalesce(sum(x.visit), 0) from (select distinct on (q.place_id) q.visit from s q where q.place_id is not null order by q.place_id, q.visit nulls last) x),
        'contentSeconds', (select coalesce(sum(x.seconds), 0) from (select distinct on (q.content_id) (q.piece->>'seconds')::integer seconds from s q where not (q.piece->>'locked')::boolean order by q.content_id) x),
        'with', (select coalesce(jsonb_agg(distinct x.name order by x.name), '[]'::jsonb) from s q, lateral (select coalesce(q.piece, q.card, q.rec)->>'by' name) x where x.name is not null and x.name <> k.name)) end
      from s)
    else jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'city', t.city, 'visibility', t.visibility, 'locked', true,
      'visitMinutes', (select coalesce(sum(x.visit), 0) from (select distinct on (q.place_id) coalesce(q.visit_minutes, h.visit_minutes) visit from public.guide_tour_parts q join public.guide_places h on h.id = q.place_id where q.tour_id = t.id order by q.place_id, q.visit_minutes nulls last) x),
      'contentSeconds', (select coalesce(sum(c.seconds), 0) from public.guide_content c where c.withdrawn_at is null and c.published_at <= now() and c.id in (select q.content_id from public.guide_tour_parts q where q.tour_id = t.id))) end
    from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id, lateral (select public.guide_may(p_user, t.visibility, t.id, null, null) may) m
    where t.id = p_tour and t.published_at <= now() and t.withdrawn_at is null and (m.may or t.visibility = 'premium') and exists (select 1 from public.guide_tour_parts p where p.tour_id = t.id);
$$;

-- Where a tour is, is worked out from the places this person may know, and not at all for a tour that is closed: otherwise its middle would show where they are.
create or replace function public.guide_works_near(p_user uuid, p_kinds text[], p_city text, p_lat double precision, p_lon double precision)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.card order by (x.card->>'locked')::boolean, x.card->>'title', x.card->>'id'), '[]'::jsonb) from (
    select public.guide_card(p_user, t.id) card from public.guide_tours t
      left join lateral (select avg(g.lat) lat, avg(g.lon) lon from public.guide_tour_parts p join public.guide_places g on g.id = p.place_id
        where p.tour_id = t.id and public.guide_may(p_user, t.visibility, t.id, null, null) and g.published_at <= now() and g.withdrawn_at is null and public.guide_may(p_user, g.visibility, null, null, g.id)) u on true
      where t.kind = any(p_kinds) and t.published_at <= now() and t.withdrawn_at is null and (char_length(btrim(p_city)) >= 2 and strpos(lower(p_city), lower(t.city)) > 0
        or p_lat is not null and p_lon is not null and abs(u.lat - p_lat) < 0.3 and abs(u.lon - p_lon) * cos(radians(p_lat)) < 0.3)) x
    where x.card is not null;
$$;

create or replace function public.guide_tour_for_inside(p_user uuid, p_tour uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'about', t.about, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'city', t.city, 'lang', t.lang, 'visibility', t.visibility, 'parts', (
      select coalesce(jsonb_agg(jsonb_build_object('n', s.n, 'needed', s.needed, 'visit', s.visit, 'place',
          case when g.id is not null then jsonb_build_object('id', g.id, 'name', g.name, 'address', g.address, 'lat', g.lat, 'lon', g.lon, 'kind', g.kind, 'indoors', g.indoors, 'about', g.about, 'hours', g.hours, 'osm', g.osm) end, 'content', s.piece)
          || case when s.card is not null then jsonb_build_object('tour', s.card) when s.rec is not null then jsonb_build_object('recommendation', s.rec) else '{}'::jsonb end order by s.n), '[]'::jsonb)
      from public.guide_parts_seen(p_user, t.id) s left join public.guide_places g on g.id = s.place_id))
  from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id
  where t.id = p_tour and t.published_at <= now() and t.withdrawn_at is null and public.guide_may(p_user, t.visibility, t.id, null, null);
$$;

create or replace function public.guide_profile_inside(p_creator uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() id), k as (select c.* from public.creators c where c.id = p_creator and c.published_at <= now()),
  works as (select t.kind, t.title, t.id, public.guide_card(me.id, t.id) card from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_tours t on t.terms_id = e.id),
  -- Only the work of others in which this person may see something of the guide.
  others as (select t.id, t.title, x.card from me, k, public.guide_tours t join public.creator_terms o on o.id = t.terms_id, lateral (select public.guide_card(me.id, t.id) card) x
      where o.creator_id <> k.id and not (x.card->>'locked')::boolean and exists (select 1 from public.guide_parts_seen(me.id, t.id) s where coalesce(s.piece, s.card, s.rec)->>'byId' = k.id::text)),
  stories as (select c.id, c.topic, g.name place, public.guide_piece(me.id, c.id) - 'body' - 'file' - 'version' - 'by' - 'byId' piece, public.guide_may(me.id, g.visibility, null, null, g.id) may_place,
        (select coalesce(jsonb_agg(distinct w.card->>'title'), '[]'::jsonb) from public.guide_tour_parts p, lateral (select public.guide_card(me.id, p.tour_id) card) w where p.content_id = c.id and not (w.card->>'locked')::boolean) held
      from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_content c on c.terms_id = e.id join public.guide_places g on g.id = c.place_id),
  told as (select s.*, (s.piece->>'locked')::boolean locked from stories s where s.piece is not null),
  recs as (select r.sort, r.title, r.id, public.guide_rec(me.id, r.id) rec from me, k join public.guide_recommendations r on r.creator_id = k.id)
  select jsonb_build_object('id', k.id, 'name', k.name, 'about', k.about, 'goodAt', k.good_at, 'regions', k.regions, 'langs', k.langs,
      'topics', (select coalesce(jsonb_agg(distinct s.topic), '[]'::jsonb) from told s where not s.locked),
      'works', (select coalesce(jsonb_agg(w.card order by array_position(array['tour', 'route', 'series', 'list'], w.kind), w.title, w.id), '[]'::jsonb) from works w where w.card is not null),
      'others', (select coalesce(jsonb_agg(o.card order by o.title, o.id), '[]'::jsonb) from others o),
      'stories', (select coalesce(jsonb_agg(s.piece || jsonb_build_object('place', case when s.may_place and not s.locked then s.place end, 'within', case when s.locked then '[]'::jsonb else s.held end)
        order by s.locked, case when not s.locked then s.place end, s.piece->>'title', s.id), '[]'::jsonb) from told s),
      'recommendations', (select coalesce(jsonb_agg(r.rec order by r.sort, r.title, r.id), '[]'::jsonb) from recs r where r.rec is not null))
    from k;
$$;

-- ============ 7. S1 and S2: a closed place stays closed in walks, links and plans ============
-- A stop is a copy: a name, an address and a point. guide_place says which closed place it is a copy of. Only the server sets it, and nobody without the access reads such a stop.
alter table public.route_stops add column if not exists guide_place uuid;
alter table public.trip_stops add column if not exists guide_place uuid;
alter table public.route_guides add column if not exists guide_place uuid;
alter table public.route_shares add column if not exists left_out boolean not null default false;

create or replace function public.guide_stop_open(p_user uuid, p_place uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_place is null or exists (select 1 from public.guide_places g where g.id = p_place and public.guide_may(p_user, g.visibility, null, null, g.id));
$$;
-- The same for the person who asks, for the rules of the tables. It tells nobody more than the tables do.
create or replace function public.stop_open(p_place uuid)
returns boolean language sql stable security definer set search_path = '' as $$ select public.guide_stop_open(auth.uid(), p_place) $$;

-- Was this place ever given to the person or their family, now or before?
create or replace function public.guide_had(p_user uuid, p_place uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guide_access a where (a.user_id = p_user or exists (select 1 from public.family_members m where m.family_id = a.family_id and m.user_id = p_user))
    and (a.place_id = p_place or exists (select 1 from public.guide_tour_parts t where t.tour_id = a.tour_id and t.place_id = p_place)));
$$;
-- Which closed place is this a copy of? From somebody who had it: the same name within 150 metres, or the same point. From anybody else only an exact copy, the
-- same name at the same point, and not of a place everybody can find anyway: nobody should find out by trying names where something is hidden.
create or replace function public.guide_copy_of(p_maker uuid, p_place uuid, p_name text, p_lat double precision, p_lon double precision)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guide_places g, lateral (select lower(btrim(p_name)) = lower(g.name) same, 111195 * sqrt(power(g.lat - p_lat, 2) + power((g.lon - p_lon) * cos(radians(p_lat)), 2)) away) d
    where g.id = p_place and case when public.guide_had(p_maker, g.id) then d.away <= 3 or d.same and d.away <= 150
      else d.same and d.away <= 3 and not exists (select 1 from public.places p where lower(p.name) = lower(g.name) and abs(p.lat - g.lat) < 0.002 and abs(p.lon - g.lon) < 0.004)
        and not exists (select 1 from public.guide_places o where o.visibility = 'public' and o.published_at <= now() and o.withdrawn_at is null and lower(o.name) = lower(g.name) and abs(o.lat - g.lat) < 0.002 and abs(o.lon - g.lon) < 0.004) end);
$$;
create or replace function public.guide_spot(p_maker uuid, p_name text, p_lat double precision, p_lon double precision)
returns uuid language sql stable security definer set search_path = '' as $$
  select g.id from public.guide_places g where g.visibility <> 'public' and g.published_at is not null and g.lat between p_lat - 0.002 and p_lat + 0.002 and public.guide_copy_of(p_maker, g.id, p_name, p_lat, p_lon)
    order by power(g.lat - p_lat, 2) + power(g.lon - p_lon, 2), g.id limit 1;
$$;

create or replace function public.stop_marked()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('lw.mark', true) = 'on' then return new; end if; -- guide_mark below
  if tg_op = 'UPDATE' then
    new.guide_place := old.guide_place; -- what a phone sends here does not count
    if (new.name, new.latitude, new.longitude) is not distinct from (old.name, old.latitude, old.longitude) then return new; end if;
    -- Another name, or a pin moved a little: it is still that place.
    if old.guide_place is not null and exists (select 1 from public.guide_places g where g.id = old.guide_place and 111195 * sqrt(power(g.lat - new.latitude, 2) + power((g.lon - new.longitude) * cos(radians(g.lat)), 2)) <= 150) then return new; end if;
  end if;
  new.guide_place := public.guide_spot(auth.uid(), new.name, new.latitude, new.longitude);
  return new;
end;
$$;
drop trigger if exists stop_marked on public.route_stops;
create trigger stop_marked before insert or update on public.route_stops for each row execute function public.stop_marked();
drop trigger if exists stop_marked on public.trip_stops;
create trigger stop_marked before insert or update on public.trip_stops for each row execute function public.stop_marked();

-- The guide somebody made for a stop is kept by the name and address of the stop.
create or replace function public.route_guide_marked()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.guide_place := coalesce(
    (select s.guide_place from public.route_stops s where s.route_id = new.route_id and s.guide_place is not null and s.name || '|' || coalesce(nullif(s.address, ''), s.name) = new.place limit 1),
    (select g.id from public.guide_places g where g.visibility <> 'public' and g.published_at is not null and g.name || '|' || coalesce(nullif(g.address, ''), g.name) = new.place limit 1));
  return new;
end;
$$;
drop trigger if exists route_guide_marked on public.route_guides;
create trigger route_guide_marked before insert on public.route_guides for each row execute function public.route_guide_marked();

-- What is there already: copies of a place in walks and plans, and links that are out. Called for every closed place now, and whenever one is closed or moved.
create or replace function public.guide_mark(p_place uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_g public.guide_places%rowtype; s record;
begin
  select * into v_g from public.guide_places g where g.id = p_place and g.visibility <> 'public' and g.published_at is not null;
  if not found then return; end if;
  perform set_config('lw.mark', 'on', true);
  update public.route_stops x set guide_place = v_g.id from public.routes r where r.id = x.route_id and x.guide_place is null and x.latitude between v_g.lat - 0.002 and v_g.lat + 0.002
    and (public.guide_copy_of(r.owner_id, v_g.id, x.name, x.latitude, x.longitude) or exists (select 1 from public.family_members m where m.family_id = r.family_id and public.guide_copy_of(m.user_id, v_g.id, x.name, x.latitude, x.longitude)));
  update public.trip_stops x set guide_place = v_g.id where x.guide_place is null and x.latitude between v_g.lat - 0.002 and v_g.lat + 0.002 and public.guide_copy_of(x.created_by, v_g.id, x.name, x.latitude, x.longitude);
  perform set_config('lw.mark', '', true);
  update public.route_guides x set guide_place = v_g.id where x.guide_place is null and (x.place = v_g.name || '|' || coalesce(nullif(v_g.address, ''), v_g.name)
    or exists (select 1 from public.route_stops q where q.route_id = x.route_id and q.guide_place = v_g.id and q.name || '|' || coalesce(nullif(q.address, ''), q.name) = x.place));
  for s in select h.route_id, h.content, (select coalesce(jsonb_agg(e.v order by e.n), '[]'::jsonb) from jsonb_array_elements(h.content->'stops') with ordinality e(v, n)
      where not public.guide_copy_of(h.created_by, v_g.id, e.v->>'name', (e.v->>'lat')::double precision, (e.v->>'lon')::double precision)) stops
      from public.route_shares h where jsonb_typeof(h.content->'stops') = 'array' loop
    if jsonb_array_length(s.stops) < jsonb_array_length(s.content->'stops') then
      update public.route_shares h set left_out = true, content = s.content || jsonb_build_object('stops', s.stops) where h.route_id = s.route_id;
    end if;
  end loop;
end;
$$;
create or replace function public.guide_place_marks()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.guide_mark(new.id);
  return null;
end;
$$;
drop trigger if exists guide_place_marks on public.guide_places;
create trigger guide_place_marks after insert or update of visibility, published_at, name, address, lat, lon on public.guide_places for each row execute function public.guide_place_marks();

-- ---- Other copies of a walk that the family or the other crews read ----
-- The name and address of a stop, as the app writes it: does it belong to a place that is not for everybody? Asked only about places the person had, and stops of the walk that are marked.
create or replace function public.guide_key_closed(p_maker uuid, p_route uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.route_stops s where s.route_id = p_route and s.guide_place is not null and s.name || '|' || coalesce(nullif(s.address, ''), s.name) = p_key and not public.guide_stop_open(null, s.guide_place))
    or exists (select 1 from public.guide_places g where g.visibility <> 'public' and g.published_at is not null and (g.name || '|' || coalesce(nullif(g.address, ''), g.name) = p_key or g.name = p_key) and public.guide_had(p_maker, g.id));
$$;
-- The answers of the form are kept beside a walk and read by the whole family. What they say about a tour or a place that is not for everybody stays on the phone of the person.
create or replace function public.guide_open_plan(p_maker uuid, p_route uuid, p_data jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  with a as (select p_data->'ask' ask, p_data#>'{ask,guide}' guide, exists (select 1 from public.guide_tours t where t.id::text = p_data#>>'{ask,guide,tour,id}' and t.visibility <> 'public') closed),
  g as (select case when jsonb_typeof(a.guide) <> 'object' then a.guide else (case when a.closed then a.guide - 'tour' - 'left' - 'warnings' else a.guide end)
      || case when jsonb_typeof(a.guide->'stops') = 'object' then jsonb_build_object('stops', (select coalesce(jsonb_object_agg(e.key, e.value || case when jsonb_typeof(e.value->'pieces') = 'array' then jsonb_build_object('pieces',
            (select coalesce(jsonb_agg(p.v order by p.n), '[]'::jsonb) from jsonb_array_elements(e.value->'pieces') with ordinality p(v, n) where not exists (select 1 from public.guide_content c where c.id::text = p.v->>'id' and c.visibility <> 'public'))) else '{}'::jsonb end), '{}'::jsonb)
          from jsonb_each(a.guide->'stops') e where jsonb_typeof(e.value) = 'object' and not public.guide_key_closed(p_maker, p_route, e.key))) else '{}'::jsonb end
      || case when not a.closed and jsonb_typeof(a.guide->'left') = 'array' then jsonb_build_object('left', (select coalesce(jsonb_agg(l.v order by l.n), '[]'::jsonb) from jsonb_array_elements(a.guide->'left') with ordinality l(v, n) where not public.guide_key_closed(p_maker, p_route, l.v->>'name'))) else '{}'::jsonb end end guide from a),
  m as (select case when jsonb_typeof(a.ask#>'{made,stops}') = 'array' then jsonb_build_object('made', (a.ask->'made') || jsonb_build_object('stops',
      (select coalesce(jsonb_agg(x.v order by x.n), '[]'::jsonb) from jsonb_array_elements(a.ask#>'{made,stops}') with ordinality x(v, n) where not public.guide_key_closed(p_maker, p_route, x.v#>>'{}')))) else '{}'::jsonb end made from a)
  select case when jsonb_typeof(a.ask) is distinct from 'object' then p_data else p_data || jsonb_build_object('ask', a.ask || case when g.guide is null then '{}'::jsonb else jsonb_build_object('guide', g.guide) end || m.made) end from a, g, m;
$$;
create or replace function public.route_plan_opened()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.data := public.guide_open_plan(auth.uid(), new.route_id, new.data);
  return new;
end;
$$;
drop trigger if exists route_plan_opened on public.route_plans;
create trigger route_plan_opened before insert or update on public.route_plans for each row execute function public.route_plan_opened();
-- A place somebody chose for an idea of the family.
create or replace function public.route_suggestion_opened()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(new.suggested_stops) = 'array' then
    new.suggested_stops := (select coalesce(jsonb_agg(e.v order by e.n), '[]'::jsonb) from jsonb_array_elements(new.suggested_stops) with ordinality e(v, n)
      where jsonb_typeof(e.v->'lat') is distinct from 'number' or jsonb_typeof(e.v->'lon') is distinct from 'number' or public.guide_spot(auth.uid(), e.v->>'name', (e.v->>'lat')::double precision, (e.v->>'lon')::double precision) is null);
  end if;
  return new;
end;
$$;
drop trigger if exists route_suggestion_opened on public.route_suggestions;
create trigger route_suggestion_opened before insert or update of suggested_stops on public.route_suggestions for each row execute function public.route_suggestion_opened();
-- A ticket for such a place is shown to others only when they have the place too. Who added it keeps it.
create or replace function public.sees_walk_ticket(p_id uuid)
returns boolean language sql stable security definer set search_path = 'public' as $$
  select exists (select 1 from public.walk_tickets t where t.id = p_id and t.keep_until >= current_date and (
    t.made_by = auth.uid()
    or ((t.seen_by = 'all' and t.trip_id is not null and public.trip_crew_of(t.trip_id) is not null)
    or (t.seen_by = 'crew' and t.trip_id is not null and t.crew_id is not null and public.trip_crew_of(t.trip_id) = t.crew_id)
    or (t.seen_by = 'all' and t.trip_id is null and t.route_id is not null and public.walks_route(t.route_id)))
    and not exists (select 1 from public.guide_places g where g.visibility <> 'public' and g.published_at is not null and g.name || '|' || coalesce(nullif(g.address, ''), g.name) = t.place and not public.guide_stop_open(auth.uid(), g.id))
    and not exists (select 1 from public.trip_stops s where s.trip_id = t.trip_id and s.guide_place is not null and s.name || '|' || coalesce(nullif(s.address, ''), s.name) = t.place and not public.guide_stop_open(auth.uid(), s.guide_place))
    and not exists (select 1 from public.route_stops s where s.route_id = t.route_id and s.guide_place is not null and s.name || '|' || coalesce(nullif(s.address, ''), s.name) = t.place and not public.guide_stop_open(auth.uid(), s.guide_place))));
$$;

-- The name of a tour that is not for everybody does not travel with a link of somebody who has it.
create or replace function public.guide_link_title(p_maker uuid, p_title text, p_city text)
returns text language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.guide_tours t where t.visibility = 'exclusive' and t.published_at is not null and strpos(lower(p_title), lower(t.title)) > 0
      and exists (select 1 from public.guide_access a where a.tour_id = t.id and (a.user_id = p_maker or exists (select 1 from public.family_members m where m.family_id = a.family_id and m.user_id = p_maker))))
    then 'A walk' || coalesce(' in ' || nullif(btrim(p_city), ''), '') else p_title end;
$$;

do $$
declare v_id uuid;
begin
  for v_id in select g.id from public.guide_places g where g.visibility <> 'public' and g.published_at is not null loop perform public.guide_mark(v_id); end loop;
  update public.route_shares h set content = h.content || jsonb_build_object('title', public.guide_link_title(h.created_by, h.content->>'title', h.content->>'city'))
    where h.content->>'title' is distinct from public.guide_link_title(h.created_by, h.content->>'title', h.content->>'city');
  update public.route_plans p set data = public.guide_open_plan((select r.owner_id from public.routes r where r.id = p.route_id), p.route_id, p.data)
    where p.data is distinct from public.guide_open_plan((select r.owner_id from public.routes r where r.id = p.route_id), p.route_id, p.data);
end;
$$;

-- Reading. A stop of a day is seen when its stop is: the rule of route_stops holds inside this one.
drop policy if exists route_stops_select_route_viewer on public.route_stops;
create policy route_stops_select_route_viewer on public.route_stops for select using (public.can_view_route(route_id) and (guide_place is null or public.stop_open(guide_place)));
drop policy if exists route_stops_update_route_editor on public.route_stops;
create policy route_stops_update_route_editor on public.route_stops for update using (public.can_edit_route(route_id) and (guide_place is null or public.stop_open(guide_place))) with check (public.can_edit_route(route_id));
drop policy if exists route_stops_delete_route_editor on public.route_stops;
create policy route_stops_delete_route_editor on public.route_stops for delete using (public.can_edit_route(route_id) and (guide_place is null or public.stop_open(guide_place)));
drop policy if exists route_day_stops_select on public.route_day_stops;
create policy route_day_stops_select on public.route_day_stops for select to authenticated
  using (exists (select 1 from public.route_days d where d.id = day_id and public.can_view_route(d.route_id)) and exists (select 1 from public.route_stops s where s.id = stop_id));
drop policy if exists route_guides_select on public.route_guides;
create policy route_guides_select on public.route_guides for select to authenticated using (public.can_view_route(route_id) and (guide_place is null or public.stop_open(guide_place)));

-- The link. It is for people without an account, so nothing that is not for everybody goes into it, whoever makes it.
-- The invitations (20270101110000) may come after this or not at all: then this brings the column and the fourth value, and no older share_route stays beside it.
-- When they come later, run this file once more: theirs does not know what is closed.
alter table public.route_shares add column if not exists shown_name text check (char_length(shown_name) between 1 and 60);
drop function if exists public.share_route(uuid, uuid[], text);
create or replace function public.share_route(p_route_id uuid, p_stop_ids uuid[], p_note text default '', p_name text default null)
returns text language plpgsql security definer set search_path = 'public' as $$
declare v_stops jsonb; v_out boolean; v_token text; v_name text := nullif(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then raise exception 'You are not allowed to share this walk'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'The message is too long'; end if;
  if char_length(v_name) > 60 then raise exception 'The name is too long'; end if;
  select jsonb_agg(jsonb_build_object('name', s.name, 'address', s.address, 'lat', s.latitude, 'lon', s.longitude, 'minutes', s.visit_minutes) order by s.position) filter (where public.guide_stop_open(null, s.guide_place)),
    coalesce(bool_or(not public.guide_stop_open(null, s.guide_place)), false)
  into v_stops, v_out from public.route_stops s where s.route_id = p_route_id and s.id = any(p_stop_ids);
  if v_stops is null and v_out then raise exception 'These places are only for people who have access to them, so they cannot be in a link'; end if;
  if v_stops is null then raise exception 'Choose at least one place'; end if;
  insert into public.route_shares(route_id, content, created_by, shown_name, left_out)
  select r.id, jsonb_build_object('title', public.guide_link_title(auth.uid(), r.title, r.city), 'city', coalesce(r.city, ''), 'note', trim(coalesce(p_note, '')), 'stops', v_stops), auth.uid(), v_name, v_out
  from public.routes r where r.id = p_route_id
  on conflict (route_id) do update set content = excluded.content, shown_name = excluded.shown_name, created_by = excluded.created_by, left_out = excluded.left_out, updated_at = now(),
    -- A year from when the link was made, not from the last change. One that has ended does not come back: the walk gets a new one.
    expires_at = case when route_shares.expires_at > now() then route_shares.expires_at else excluded.expires_at end,
    token = case when route_shares.expires_at > now() then route_shares.token else excluded.token end
  returning token into v_token;
  return v_token;
end;
$$;
-- A link whose places have all been closed opens like one that is turned off.
create or replace function public.open_shared_walk(p_token text)
returns jsonb language sql stable security definer set search_path = 'public' as $$
  select s.content || case when s.shown_name is null then '{}'::jsonb else jsonb_build_object('by', s.shown_name) end from public.route_shares s
  join public.routes r on r.id = s.route_id and r.deleted_at is null
  where char_length(p_token) = 32 and s.token = p_token and s.expires_at > now() and not (s.left_out and s.content->'stops' = '[]'::jsonb);
$$;

-- Saving a walk. It works with the rights of the owner of the function now, because it has to keep what the person does not see; who may save is asked first, as before.
create or replace function public.replace_family_route_stops(p_route_id uuid, p_stops jsonb)
returns integer language plpgsql security definer set search_path = 'public' as $$
declare
  v_count integer := 0;
  v_hidden uuid[]; -- stops of this walk that the person may not see: they stay, and nobody is told
  v_before jsonb;
  v_spot uuid;
  s record;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then
    raise exception 'You are not allowed to edit this route';
  end if;
  if p_stops is null or jsonb_typeof(p_stops) <> 'array' then
    raise exception 'Stops must be supplied as a JSON array';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_stops) as x(id uuid)
    where x.id is not null group by x.id having count(*) > 1
  ) then raise exception 'Duplicate stop identifiers were supplied'; end if;

  select coalesce(array_agg(r.id), '{}') into v_hidden from public.route_stops r where r.route_id = p_route_id and r.guide_place is not null and not public.guide_stop_open(auth.uid(), r.guide_place);
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'position', r.position)), '[]'::jsonb) into v_before from public.route_stops r where v_hidden <> '{}' and r.route_id = p_route_id and not r.id = any(v_hidden);
  delete from public.route_stops rs
  where rs.route_id = p_route_id and not rs.id = any(v_hidden)
    and not exists (
      select 1 from jsonb_to_recordset(p_stops) as x(id uuid) where x.id = rs.id
    );
  update public.route_stops set position = position + 1000000 where route_id = p_route_id;

  for s in
    select * from jsonb_to_recordset(p_stops) as x(
      id uuid, position integer, name text, address text,
      latitude double precision, longitude double precision,
      arrival_time time, visit_minutes integer, opening_hours text,
      hours_source text, notes text, visited boolean,
      actual_arrival_at timestamptz, actual_departure_at timestamptz,
      skip_status text, time_fixed boolean, late_ok_minutes integer
    ) order by position
  loop
    if s.position is null or s.position < 0 or coalesce(trim(s.name),'') = '' or coalesce(trim(s.address),'') = '' then
      raise exception 'Each stop requires a valid position, name and address';
    end if;
    -- A phone that still has what was closed since sends it once more: it is there already.
    if s.id = any(v_hidden) then continue; end if;
    if s.id is null and v_hidden <> '{}' then
      v_spot := public.guide_spot(auth.uid(), s.name, s.latitude, s.longitude);
      if not public.guide_stop_open(auth.uid(), v_spot) and exists (select 1 from public.route_stops r where r.route_id = p_route_id and r.guide_place = v_spot) then continue; end if;
    end if;
    if s.id is null then
      insert into public.route_stops(route_id,position,name,address,latitude,longitude,arrival_time,visit_minutes,opening_hours,hours_source,notes,visited,actual_arrival_at,actual_departure_at,skip_status,time_fixed,late_ok_minutes)
      values (p_route_id,s.position,trim(s.name),trim(s.address),s.latitude,s.longitude,s.arrival_time,s.visit_minutes,s.opening_hours,s.hours_source,s.notes,coalesce(s.visited,false),s.actual_arrival_at,s.actual_departure_at,
        case when coalesce(s.visited,false) then null else nullif(s.skip_status,'') end,
        coalesce(s.time_fixed,false),s.late_ok_minutes);
    else
      update public.route_stops set
        position=s.position,name=trim(s.name),address=trim(s.address),
        latitude=s.latitude,longitude=s.longitude,arrival_time=s.arrival_time,
        visit_minutes=s.visit_minutes,opening_hours=s.opening_hours,
        hours_source=s.hours_source,notes=s.notes,visited=coalesce(s.visited,visited),
        actual_arrival_at=coalesce(s.actual_arrival_at,actual_arrival_at),
        actual_departure_at=coalesce(s.actual_departure_at,actual_departure_at),
        -- '' puts the stop back in the route; a missing value (older app) changes nothing.
        skip_status=case when coalesce(s.visited,visited) then null when s.skip_status is null then skip_status else nullif(s.skip_status,'') end,
        -- An older app does not send these, so its saves keep them.
        time_fixed=coalesce(s.time_fixed,time_fixed),late_ok_minutes=coalesce(s.late_ok_minutes,late_ok_minutes)
      where id=s.id and route_id=p_route_id;
      if not found then raise exception 'Stop % does not belong to this route',s.id; end if;
    end if;
    v_count := v_count + 1;
  end loop;
  if v_hidden <> '{}' then
    -- What is hidden goes back to where it was: after the stop it followed.
    update public.route_stops r set position = 2000000 + p.n from (
      select x.id, row_number() over (order by x.main, x.hidden, x.position) - 1 n from (
        select q.id, q.position, q.id = any(v_hidden) hidden, case when not q.id = any(v_hidden) then q.position else coalesce((select a.position from jsonb_to_recordset(v_before) b(id uuid, position integer)
          join public.route_stops a on a.id = b.id and a.position < 1000000 where b.position < q.position - 1000000 order by b.position desc limit 1), -1) end main
        from public.route_stops q where q.route_id = p_route_id) x) p where r.id = p.id;
    update public.route_stops set position = position - 2000000 where route_id = p_route_id;
  end if;
  return v_count;
end;
$$;

create or replace function public.replace_route_day_plan(p_route_id uuid, p_days jsonb)
returns boolean language plpgsql security definer set search_path = 'public' as $$
declare
  d jsonb;
  v_day_id uuid;
  s jsonb;
  v_stop_id uuid;
  v_hidden jsonb; -- stops the person may not see, and the day each of them is in
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then
    raise exception 'You are not allowed to edit this route';
  end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' then
    raise exception 'Days must be supplied as a JSON array';
  end if;

  for d in select value from jsonb_array_elements(p_days)
  loop
    for s in select value from jsonb_array_elements(coalesce(d->'stops','[]'::jsonb))
    loop
      v_stop_id := nullif(s->>'stop_id','')::uuid;
      if v_stop_id is null or not exists (
        select 1 from public.route_stops rs where rs.id=v_stop_id and rs.route_id=p_route_id
      ) then raise exception 'A day references a stop outside this route'; end if;
    end loop;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('stop', x.stop_id, 'day', a.day_number, 'arrival', x.planned_arrival, 'status', x.status, 'at', r.position)), '[]'::jsonb) into v_hidden
    from public.route_day_stops x join public.route_days a on a.id = x.day_id join public.route_stops r on r.id = x.stop_id where a.route_id = p_route_id and r.guide_place is not null and not public.guide_stop_open(auth.uid(), r.guide_place);
  delete from public.route_days where route_id=p_route_id;
  for d in select value from jsonb_array_elements(p_days)
  loop
    insert into public.route_days(route_id,day_number,travel_date,title,start_time,end_time,time_budget_minutes)
    values (
      p_route_id,(d->>'day_number')::integer,nullif(d->>'travel_date','')::date,
      coalesce(nullif(d->>'title',''),'Day '||(d->>'day_number')),
      coalesce(nullif(d->>'start_time','')::time,'10:00'::time),
      coalesce(nullif(d->>'end_time','')::time,'18:00'::time),
      coalesce(nullif(d->>'time_budget_minutes','')::integer,480)
    ) returning id into v_day_id;
    for s in select value from jsonb_array_elements(coalesce(d->'stops','[]'::jsonb))
    loop
      if exists (select 1 from jsonb_array_elements(v_hidden) h(v) where h.v->>'stop' = s->>'stop_id') then continue; end if;
      insert into public.route_day_stops(day_id,stop_id,position,planned_arrival,status)
      values (
        v_day_id,(s->>'stop_id')::uuid,(s->>'position')::integer,
        nullif(s->>'planned_arrival','')::time,
        coalesce(nullif(s->>'status',''),'planned')
      );
    end loop;
  end loop;
  if v_hidden <> '[]'::jsonb and jsonb_array_length(p_days) > 0 then
    -- Back into the day they were in, or the last one there is, in the order of the walk.
    insert into public.route_day_stops(day_id, stop_id, position, planned_arrival, status)
    select a.id, (h.v->>'stop')::uuid, 1000000 + (h.v->>'at')::integer, (h.v->>'arrival')::time, h.v->>'status' from jsonb_array_elements(v_hidden) h(v),
      lateral (select q.id from public.route_days q where q.route_id = p_route_id order by (q.day_number = (h.v->>'day')::integer) desc, q.day_number desc limit 1) a;
    update public.route_day_stops r set position = p.n from (
      select x.id, row_number() over (partition by x.day_id order by x.main, x.position) - 1 n from (
        select q.id, q.day_id, q.position, case when q.position < 1000000 then q.position else coalesce((select max(o.position) from public.route_day_stops o join public.route_stops w on w.id = o.stop_id
          where o.day_id = q.day_id and o.position < 1000000 and w.position < q.position - 1000000), -1) end main
        from public.route_day_stops q join public.route_days a on a.id = q.day_id where a.route_id = p_route_id) x) p where r.id = p.id;
  end if;
  return true;
end;
$$;

-- The plan of a trip. Every person sees what they have access to, themselves or through their family. Who runs the trip is told that some do not see everything, not what or who.
create or replace function public.trip_left_out(p_trip uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_stops s, lateral (
      select p.user_id from public.trip_people p where p.trip_id = p_trip and p.status = 'in'
      union select f.user_id from public.trip_crews c join public.family_members f on f.family_id = c.family_id where c.trip_id = p_trip and c.status = 'in') u
    where s.trip_id = p_trip and s.crew_id is null and s.guide_place is not null and not public.guide_stop_open(u.user_id, s.guide_place));
$$;
create or replace function public.my_trip_plans()
returns jsonb language sql stable security definer set search_path = 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('trip', t.id, 'rev', t.plan_rev, 'stops',
    coalesce((select jsonb_agg(public.trip_stop_json(s) order by s.day, s.position, s.created_at) from public.trip_stops s
      where s.trip_id = t.id and (s.crew_id is null or s.crew_id = m.crew_id) and public.guide_stop_open(auth.uid(), s.guide_place)), '[]'::jsonb))
    || case when public.trip_can_run(t.id) and public.trip_left_out(t.id) then jsonb_build_object('left_out', true) else '{}'::jsonb end), '[]'::jsonb)
  from (select x.trip_id, public.trip_crew_of(x.trip_id) as crew_id from (
      select p.trip_id from public.trip_people p where p.user_id = auth.uid()
      union
      select c.trip_id from public.trip_crews c join public.family_members f on f.family_id = c.family_id where f.user_id = auth.uid()
    ) x where auth.uid() is not null) m
  join public.trips t on t.id = m.trip_id where m.crew_id is not null;
$$;

create or replace function public.save_trip_plan(p_trip uuid, p_rev integer, p_stops jsonb)
returns integer language plpgsql security definer set search_path = 'public' as $$
declare v_rev integer; v_known uuid[]; v_hidden uuid[]; v_before jsonb; v_spot uuid; r record;
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can change the plan for everybody'; end if;
  select plan_rev into v_rev from public.trips where id = p_trip for update;
  if v_rev is distinct from p_rev then raise exception 'The plan has just been changed on another phone. Look at it again first'; end if;
  if jsonb_typeof(p_stops) is distinct from 'array' or jsonb_array_length(p_stops) > 150 then raise exception 'The plan is too long'; end if;
  -- What the organiser may not see stays in the plan for those who may.
  select coalesce(array_agg(s.id), '{}') into v_hidden from public.trip_stops s where s.trip_id = p_trip and s.crew_id is null and s.guide_place is not null and not public.guide_stop_open(auth.uid(), s.guide_place);
  select coalesce(array_agg(s.id), '{}'), coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'day', s.day, 'position', s.position)), '[]'::jsonb) into v_known, v_before from public.trip_stops s where s.trip_id = p_trip and s.crew_id is null and not s.id = any(v_hidden);
  delete from public.trip_stops s where s.trip_id = p_trip and s.crew_id is null and not s.id = any(v_hidden);
  -- A number is kept only when it was already in this plan.
  for r in select value as stop, ordinality::int as n from jsonb_array_elements(p_stops) with ordinality loop
    if v_hidden <> '{}' then
      v_spot := public.guide_spot(auth.uid(), r.stop->>'name', (r.stop->>'lat')::double precision, (r.stop->>'lon')::double precision);
      if (r.stop->>'id') = any(v_hidden::text[]) or not public.guide_stop_open(auth.uid(), v_spot) and exists (select 1 from public.trip_stops s where s.id = any(v_hidden) and s.guide_place = v_spot) then continue; end if;
    end if;
    perform public.put_trip_stop(p_trip, null, r.n, case when (r.stop->>'id') = any(select x::text from unnest(v_known) x) then r.stop else r.stop - 'id' end);
  end loop;
  -- After the stop they followed. They were made earlier than what was put there just now, so they come first among equals.
  update public.trip_stops h set position = 1 + coalesce((select n.position from jsonb_to_recordset(v_before) b(id uuid, day integer, position integer) join public.trip_stops n on n.id = b.id and n.day = h.day
    where b.day = h.day and b.position < h.position order by b.position desc limit 1), 0) where h.id = any(v_hidden);
  update public.trips set plan_rev = plan_rev + 1 where id = p_trip returning plan_rev into v_rev;
  return v_rev;
end;
$$;

create or replace function public.go_to_trip_stop(p_stop uuid, p_go boolean)
returns boolean language plpgsql security definer set search_path = 'public' as $$
declare v_trip uuid; v_crew uuid;
begin
  select trip_id into v_trip from public.trip_stops where id = p_stop and crew_id is null and public.guide_stop_open(auth.uid(), guide_place);
  if not found then raise exception 'This stop is not in the plan any more'; end if;
  v_crew := public.trip_crew_of(v_trip);
  if v_crew is null or not public.trip_my_crew(v_crew) then raise exception 'A grown-up of your crew decides'; end if;
  perform 1 from public.trips where id = v_trip for update;
  update public.trip_stops set without = case when p_go then array_remove(without, v_crew) else array_append(array_remove(without, v_crew), v_crew) end where id = p_stop;
  update public.trips set plan_rev = plan_rev + 1 where id = v_trip;
  return true;
end;
$$;

-- Guides for the stops of a plan are read and shared by whoever sees the stop.
create or replace function public.trip_common_place(p_trip uuid, p_place text)
returns boolean language sql stable security definer set search_path = 'public' as $$
  select exists (select 1 from public.trip_stops s where s.trip_id = p_trip and s.crew_id is null and s.name || '|' || coalesce(nullif(s.address, ''), s.name) = p_place and public.guide_stop_open(auth.uid(), s.guide_place));
$$;

-- ============ 8. Nobody calls the helpers from outside ============
revoke execute on function public.guide_kept(), public.guide_as(uuid, text), public.guide_who(), public.guide_word(text), public.guide_note(text, uuid, text, jsonb, jsonb), public.guide_opens(text, text), public.guide_published_stays(),
  public.guide_content_stays(), public.guide_part_noted(), public.guide_noted(), public.guide_terms_hold(), public.guide_access_stays(), public.guide_may(uuid, text, uuid, uuid, uuid), public.audio_open(uuid), public.audio_free_noted(),
  public.guide_piece_inside(uuid, uuid), public.guide_parts_seen(uuid, uuid), public.guide_card_inside(uuid, uuid), public.guide_works_near(uuid, text[], text, double precision, double precision), public.guide_tour_for_inside(uuid, uuid),
  public.guide_profile_inside(uuid), public.guide_stop_open(uuid, uuid), public.guide_had(uuid, uuid), public.guide_copy_of(uuid, uuid, text, double precision, double precision), public.guide_spot(uuid, text, double precision, double precision),
  public.stop_marked(), public.route_guide_marked(), public.guide_mark(uuid), public.guide_place_marks(), public.guide_link_title(uuid, text, text), public.guide_key_closed(uuid, uuid, text), public.guide_open_plan(uuid, uuid, jsonb), public.route_plan_opened(), public.route_suggestion_opened(), public.sees_walk_ticket(uuid), public.trip_left_out(uuid), public.trip_common_place(uuid, text) from public, anon, authenticated;
-- The rules of the tables ask it, for guests too.
revoke execute on function public.stop_open(uuid) from public;
grant execute on function public.stop_open(uuid) to anon, authenticated;
revoke execute on function public.share_route(uuid, uuid[], text, text) from public, anon;
grant execute on function public.share_route(uuid, uuid[], text, text) to authenticated;
