-- Experiments: the owner tries another text, half of the people who said Yes to counting see it. docs/COUNTING.md#experiments-ab
-- The places where one can try something are in the code (LW_PLACES in assets/js/services/count.js). Here stands what runs there, and what came out.
-- After 20270109100000_counting.sql. Safe to run again.
begin;

create table if not exists public.count_tries (
  id bigint generated always as identity primary key, place text not null, text text, -- without a text: the other way is built in the code
  goal text not null, need integer not null, started_at timestamptz not null default now(), ended_at timestamptz, result jsonb);
create unique index if not exists count_tries_one on public.count_tries (place) where ended_at is null;
alter table public.count_tries enable row level security;
revoke all on public.count_tries from public, anon, authenticated;

-- People by the way they saw, and what they did after they first saw it. Who saw both ways says nothing about either.
create or replace function public.count_try_ways(p_id bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('way', g.way, 'people', g.people, 'app', g.app, 'plan', g.plan, 'account', g.account, 'start', g.start, 'done', g.done) order by g.way), '[]'::jsonb) from (
    select s.way, count(*)::integer people, (count(*) filter (where a.app))::integer app, (count(*) filter (where a.plan))::integer plan, (count(*) filter (where a.account))::integer account,
      (count(*) filter (where a.start))::integer start, (count(*) filter (where a.done))::integer done
    from (select e.visitor, min(split_part(e.name, ':', 2)) way, min(e.id) seen from public.count_events e
      where e.kind = 'try' and e.name in (select t.place || '-' || t.id || w from public.count_tries t cross join (values (':a'), (':b')) x(w) where t.id = p_id)
      group by e.visitor having count(distinct e.name) = 1) s
    cross join lateral (select bool_or(e.name = 'app') app, bool_or(e.name = 'plan') plan, bool_or(e.name = 'account') account, bool_or(e.name = 'start') start, bool_or(e.name = 'done') done
      from public.count_events e where e.visitor = s.visitor and e.kind = 'step' and e.id > s.seen) a
    group by s.way) g;
$$;

-- What runs now. Everybody may ask: it is what stands on the pages anyway. One that was forgotten ends after 80 days, while its visits are still there.
create or replace function public.count_tries()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if (select s.data -> 'counting' ->> 'who' from public.planner_settings s) is distinct from 'everyone' then return '[]'::jsonb; end if;
  update public.count_tries t set ended_at = now(), result = public.count_try_ways(t.id) where t.ended_at is null and t.started_at < now() - interval '80 days';
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'place', t.place, 'text', t.text) order by t.id), '[]'::jsonb) from public.count_tries t where t.ended_at is null);
end;
$$;

create or replace function public.count_try_start(p_place text, p_text text, p_goal text, p_need integer)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_text text := btrim(p_text); v_id bigint;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'Only for the owner' using errcode = '42501'; end if;
  if p_place is null or p_place !~ '^[a-z][a-z0-9-]{1,24}$' then raise exception 'This place is not known' using errcode = '22023'; end if;
  if v_text is not null and (length(v_text) not between 1 and 200 or v_text ~ '[[:cntrl:]]') then raise exception 'The text has to have 1 to 200 letters, in one line' using errcode = '22023'; end if;
  if p_goal is null or p_goal not in ('app', 'plan', 'account', 'start', 'done') then raise exception 'This goal is not known' using errcode = '22023'; end if;
  if p_need is null or p_need not between 100 and 10000 then raise exception 'Each way needs 100 to 10 000 people' using errcode = '22023'; end if;
  insert into public.count_tries (place, text, goal, need) values (p_place, v_text, p_goal, p_need) on conflict do nothing returning id into v_id;
  if v_id is null then raise exception 'There is already an experiment at this place' using errcode = '23505'; end if;
  return v_id;
end;
$$;

create or replace function public.count_try_end(p_id bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'Only for the owner' using errcode = '42501'; end if;
  if not exists (select 1 from public.count_tries t where t.id = p_id) then raise exception 'This experiment is not there' using errcode = 'P0002'; end if;
  update public.count_tries t set ended_at = now(), result = public.count_try_ways(t.id) where t.id = p_id and t.ended_at is null;
  return true;
end;
$$;

create or replace function public.count_try_list()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'Only for the owner' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'place', t.place, 'text', t.text, 'goal', t.goal, 'need', t.need, 'started', t.started_at, 'ended', t.ended_at,
    'ways', coalesce(t.result, public.count_try_ways(t.id))) order by t.id desc), '[]'::jsonb) from (select * from public.count_tries x order by x.id desc limit 50) t);
end;
$$;

revoke all on function public.count_try_ways(bigint), public.count_tries(), public.count_try_start(text, text, text, integer), public.count_try_end(bigint), public.count_try_list() from public, anon, authenticated;
grant execute on function public.count_tries() to anon, authenticated;
grant execute on function public.count_try_start(text, text, text, integer), public.count_try_end(bigint), public.count_try_list() to authenticated;
commit;
