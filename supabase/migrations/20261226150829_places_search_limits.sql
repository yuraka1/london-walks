-- Cap paid Google Places requests: 100 a day and 950 a month for the whole app.
-- Google's free allowance for these requests is 1,000 a month. Days and months
-- follow Pacific Time, which Google uses for billing.
create table if not exists public.places_usage (
  day date primary key,
  requests integer not null default 0 check (requests >= 0)
);
alter table public.places_usage enable row level security;
revoke all on public.places_usage from public, anon, authenticated;

-- Reserves requests before they are sent. Returns 'ok', 'day' or 'month'.
create or replace function public.reserve_places_requests(p_count integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_daily_limit constant integer := 100;
  v_monthly_limit constant integer := 950;
  v_today date := (now() at time zone 'America/Los_Angeles')::date;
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
  insert into public.places_usage as u (day, requests) values (v_today, p_count)
    on conflict (day) do update set requests = u.requests + excluded.requests;
  return 'ok';
end;
$$;
revoke all on function public.reserve_places_requests(integer) from public, anon;
grant execute on function public.reserve_places_requests(integer) to authenticated;
