-- Counting of visits: how many come, how far they get, where they leave. docs/COUNTING.md
-- Two things are kept. count_days: totals of a day, with nobody in them. count_events: the way of one phone under a random number, only after its yes, for 90 days.
-- No name, no account, no address on the internet, no position, no text that somebody wrote.
-- Off until the owner of the project turns it on:  update public.planner_settings set data = data || '{"counting": {"who": "everyone"}}';
-- After 20270108100000_admin_switch.sql. Safe to run again.
begin;

create table if not exists public.count_days (
  day date not null, kind text not null, name text not null, from_name text not null default '',
  n integer not null default 0, people integer not null default 0, -- people: only for steps
  primary key (day, kind, name, from_name));
create table if not exists public.count_events (
  id bigint generated always as identity primary key, visitor uuid not null, at timestamptz not null default now(), day date not null,
  kind text not null, name text not null, from_name text not null default '');
create index if not exists count_events_visitor on public.count_events (visitor, day);
create index if not exists count_events_day on public.count_events (day);
create unique index if not exists count_events_step on public.count_events (visitor, day, name) where kind in ('step', 'try');
alter table public.count_days enable row level security;
alter table public.count_events enable row level security;
revoke all on public.count_days, public.count_events from public, anon, authenticated;

-- One call brings a list: [{k: kind, n: name, f: the page before, d: day, again: it is in the totals already}]. What does not fit is left out without a word.
create or replace function public.count_note(p_items jsonb, p_visitor uuid default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v record; v_today date := (now() at time zone 'utc')::date; v_day date; v_from text; v_new integer;
begin
  if (select s.data -> 'counting' ->> 'who' from public.planner_settings s) is distinct from 'everyone' or jsonb_typeof(p_items) is distinct from 'array' then return false; end if;
  -- The first of the day clears away what is old.
  if not exists (select 1 from public.count_days c where c.day = v_today) then delete from public.count_events e where e.day < v_today - 90; end if;
  for v in select x.item ->> 'k' as kind, x.item ->> 'n' as name, x.item ->> 'f' as page, x.item ->> 'd' as day, x.item -> 'again' is not distinct from 'true'::jsonb as again
      from jsonb_array_elements(p_items) with ordinality x(item, i) where x.i <= 50 and jsonb_typeof(x.item) = 'object' loop
    continue when v.name is null or not case v.kind
      when 'step' then v.name in ('site', 'app', 'plan', 'account', 'start', 'done', 'stopped', 'agreed')
      when 'town' then p_visitor is not null and v.name ~ '^[[:alpha:]][[:alpha:] .''-]{0,59}$'
      when 'try' then p_visitor is not null and v.name ~ '^[a-z][a-z0-9-]{1,39}:[a-z]$'
      when 'page' then v.name ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$'
      when 'click' then v.name ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$'
      when 'source' then v.name ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$'
      else false end;
    -- What waited for a connection comes with its day: today or one of the seven before.
    v_day := case when v.day is null then v_today else (select v_today - g from generate_series(0, 7) g where (v_today - g)::text = v.day) end;
    continue when v_day is null;
    v_from := case when v.kind in ('page', 'click') and v.page ~ '^[a-z0-9][a-z0-9:/._-]{0,59}$' then v.page else '' end;
    -- Names are made by the page. Somebody who makes up more of them than any page has gets no new ones.
    continue when not exists (select 1 from public.count_days c where c.day = v_day and c.kind = v.kind and c.name = v.name and c.from_name = v_from)
      and (select count(*) from public.count_days c where c.day = v_day) >= 2000;
    insert into public.count_days as c (day, kind, name, from_name, n) values (v_day, v.kind, v.name, v_from, case when v.again then 0 else 1 end)
      on conflict (day, kind, name, from_name) do update set n = least(c.n + excluded.n, 1000000000);
    continue when p_visitor is null
      or (select count(*) from public.count_events e where e.visitor = p_visitor and e.day = v_day) >= 500
      or (select count(*) from public.count_events e where e.day = v_day) >= 50000;
    insert into public.count_events (visitor, day, kind, name, from_name) values (p_visitor, v_day, v.kind, v.name, v_from) on conflict do nothing;
    get diagnostics v_new = row_count;
    if v.kind = 'step' and v_new = 1 then
      update public.count_days c set people = c.people + 1 where c.day = v_day and c.kind = 'step' and c.name = v.name and c.from_name = '';
    end if;
  end loop;
  return true;
end;
$$;

-- A No after a Yes. Only the phone itself knows its number.
create or replace function public.count_forget(p_visitor uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.count_events e where e.visitor = p_visitor;
$$;

-- The numbers, for those in the list app_admins. No number of a phone goes out.
create or replace function public.count_report(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_since date := (now() at time zone 'utc')::date - (least(greatest(coalesce(p_days, 30), 1), 90) - 1);
begin
  if not exists (select 1 from public.app_admins a where a.user_id = auth.uid()) then raise exception 'Only for the owner' using errcode = '42501'; end if;
  return (
    with e as (select * from public.count_events x where x.day >= v_since), d as (select * from public.count_days x where x.day >= v_since),
    -- Who has started a walk has one, and has opened the app, also where a message got lost.
    p as (select e.visitor, bool_or(e.name = 'site') site, bool_or(e.name in ('app', 'plan', 'account', 'start', 'done', 'stopped')) app, bool_or(e.name in ('plan', 'start', 'done', 'stopped')) plan,
        bool_or(e.name in ('start', 'done', 'stopped')) start, bool_or(e.name = 'done') done, bool_or(e.name = 'stopped') stopped, bool_or(e.name = 'account') account
      from e where e.kind = 'step' group by e.visitor)
    select jsonb_build_object('since', v_since,
      'path', (select jsonb_build_object('site', count(*) filter (where p.site), 'siteApp', count(*) filter (where p.site and p.app), 'app', count(*) filter (where p.app), 'plan', count(*) filter (where p.plan),
        'start', count(*) filter (where p.start), 'done', count(*) filter (where p.done), 'stopped', count(*) filter (where p.stopped and not p.done), 'account', count(*) filter (where p.account)) from p),
      'steps', (select coalesce(jsonb_object_agg(s.name, s.n), '{}'::jsonb) from (select d.name, sum(d.n)::integer n from d where d.kind = 'step' group by d.name) s),
      'accounts', (select count(*) from auth.users u where u.created_at >= v_since),
      'pages', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'n', q.n, 'people', q.people, 'next', q.next) order by q.n desc, q.name), '[]'::jsonb) from (
        select d.name, sum(d.n)::integer n, (select count(distinct e.visitor) from e where e.kind = 'page' and e.name = d.name) people,
          (select coalesce(jsonb_agg(jsonb_build_object('name', w.name, 'n', w.n) order by w.n desc, w.name), '[]'::jsonb) from (select t.name, sum(t.n)::integer n from d t where t.kind = 'page' and t.from_name = d.name and t.name <> d.name group by t.name) w) next
        from d where d.kind = 'page' group by d.name order by 2 desc, 1 limit 60) q),
      'clicks', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'page', q.from_name, 'n', q.n) order by q.n desc, q.name), '[]'::jsonb) from (
        select d.name, d.from_name, sum(d.n)::integer n from d where d.kind = 'click' group by d.name, d.from_name order by 3 desc, 1 limit 200) q),
      'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'n', q.n, 'people', q.people, 'app', q.app, 'start', q.start) order by q.n desc, q.name), '[]'::jsonb) from (
        select d.name, sum(d.n)::integer n, (select count(distinct e.visitor) from e where e.kind = 'source' and e.name = d.name) people,
          (select count(*) from p where p.app and exists (select 1 from e where e.visitor = p.visitor and e.kind = 'source' and e.name = d.name)) app,
          (select count(*) from p where p.start and exists (select 1 from e where e.visitor = p.visitor and e.kind = 'source' and e.name = d.name)) start
        from d where d.kind = 'source' group by d.name order by 2 desc, 1 limit 20) q),
      -- Experiments: people by the way they saw, and what they did after they first saw it. Who saw two ways of one experiment says nothing about either.
      'tries', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'ways', q.ways) order by q.name), '[]'::jsonb) from (
        select g.name, jsonb_agg(jsonb_build_object('way', g.way, 'people', g.people, 'app', g.app, 'plan', g.plan, 'account', g.account, 'start', g.start, 'done', g.done) order by g.way) ways from (
          select t.name, t.way, count(*)::integer people, (count(*) filter (where a.app))::integer app, (count(*) filter (where a.plan))::integer plan, (count(*) filter (where a.account))::integer account,
            (count(*) filter (where a.start))::integer start, (count(*) filter (where a.done))::integer done
          from (select e.visitor, split_part(e.name, ':', 1) as name, min(split_part(e.name, ':', 2)) way, min(e.id) seen from e where e.kind = 'try' group by 1, 2 having count(distinct e.name) = 1) t
          cross join lateral (select bool_or(e.name = 'app') app, bool_or(e.name = 'plan') plan, bool_or(e.name = 'account') account, bool_or(e.name = 'start') start, bool_or(e.name = 'done') done
            from e where e.visitor = t.visitor and e.kind = 'step' and e.id > t.seen) a
          group by t.name, t.way) g group by g.name) q),
      'towns', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'people', q.people) order by q.people desc, q.name), '[]'::jsonb) from (
        select e.name, count(distinct e.visitor) people from e where e.kind = 'town' group by e.name order by 2 desc, 1 limit 20) q),
      'days', (select coalesce(jsonb_agg(jsonb_build_object('day', q.day, 'site', q.site, 'app', q.app, 'start', q.start) order by q.day), '[]'::jsonb) from (
        select d.day, coalesce(sum(d.n) filter (where d.name = 'site'), 0)::integer site, coalesce(sum(d.n) filter (where d.name = 'app'), 0)::integer app, coalesce(sum(d.n) filter (where d.name = 'start'), 0)::integer start
        from d where d.kind = 'step' group by d.day) q)));
end;
$$;

revoke all on function public.count_note(jsonb, uuid), public.count_forget(uuid), public.count_report(integer) from public, anon, authenticated;
grant execute on function public.count_note(jsonb, uuid), public.count_forget(uuid) to anon, authenticated;
grant execute on function public.count_report(integer) to authenticated;
commit;
