-- One person cannot use up the Google searches of everybody: 40 paid requests a day each, out of 100 for all.
-- Deploy the function nearby-places of the same change first: the older one does not know the answer 'you'.
-- Only a number for each person and day is kept, for two days.
create table if not exists public.places_usage_people (
  day date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  requests integer not null default 0 check (requests >= 0),
  primary key (day, user_id)
);
create index if not exists places_usage_people_user_idx on public.places_usage_people(user_id);
alter table public.places_usage_people enable row level security;
revoke all on public.places_usage_people from public, anon, authenticated;

create or replace function public.reserve_places_requests(p_count integer)
returns text language plpgsql security definer
set search_path = ''
as $$
declare
  v_person_limit constant integer := 40;
  v_daily_limit constant integer := 100;
  v_monthly_limit constant integer := 950;
  v_today date := (now() at time zone 'America/Los_Angeles')::date;
  v_mine integer;
  v_day integer;
  v_month integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_count is null or p_count < 1 or p_count > 5 then raise exception 'Invalid request count'; end if;
  -- One reservation at a time, so parallel searches cannot pass the limit together.
  perform pg_advisory_xact_lock(hashtext('places_usage'));
  select coalesce(sum(u.requests) filter (where u.day = v_today), 0), coalesce(sum(u.requests), 0)
    into v_day, v_month
    from public.places_usage u where u.day >= date_trunc('month', v_today)::date;
  if v_month + p_count > v_monthly_limit then return 'month'; end if;
  if v_day + p_count > v_daily_limit then return 'day'; end if;
  select coalesce(sum(p.requests), 0) into v_mine from public.places_usage_people p where p.day = v_today and p.user_id = auth.uid();
  if v_mine + p_count > v_person_limit then return 'you'; end if;
  delete from public.places_usage_people p where p.day < v_today - 1;
  insert into public.places_usage_people as p (day, user_id, requests) values (v_today, auth.uid(), p_count)
    on conflict (day, user_id) do update set requests = p.requests + excluded.requests;
  insert into public.places_usage as u (day, requests) values (v_today, p_count)
    on conflict (day) do update set requests = u.requests + excluded.requests;
  return 'ok';
end;
$$;
