-- "Time to go": one message to a person's own phones before the walk, also when the app is closed.
create table if not exists public.leave_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  at timestamptz not null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 240),
  created_at timestamptz not null default now()
);
create index if not exists leave_reminders_at_idx on public.leave_reminders(at);
alter table public.leave_reminders enable row level security;
revoke all on public.leave_reminders from public, anon, authenticated;

create or replace function public.save_leave_reminder(p_at timestamptz, p_title text, p_body text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_at is null or p_at <= now() or p_at > now() + interval '400 days' then raise exception 'The time of the reminder has to be ahead'; end if;
  insert into public.leave_reminders(user_id, at, title, body) values (auth.uid(), p_at, left(btrim(p_title), 120), left(btrim(coalesce(p_body, '')), 240))
  on conflict (user_id) do update set at = excluded.at, title = excluded.title, body = excluded.body, created_at = now();
  return true;
end;
$$;
create or replace function public.drop_leave_reminder()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.leave_reminders where user_id = auth.uid(); return found;
end;
$$;

-- For the server function only. What is due is taken away at once, so nobody hears it twice; after half an hour it is of no use any more.
create or replace function public.take_leave_reminders()
returns jsonb language sql security definer set search_path = public as $$
  with due as (delete from public.leave_reminders where at <= now() returning user_id, at, title, body)
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'title', due.title, 'body', due.body)), '[]'::jsonb)
  from due join public.push_devices d on d.user_id = due.user_id where due.at > now() - interval '30 minutes';
$$;

revoke execute on function public.take_leave_reminders() from public, anon, authenticated;
revoke execute on function public.save_leave_reminder(timestamptz,text,text), public.drop_leave_reminder() from public, anon;
grant execute on function public.save_leave_reminder(timestamptz,text,text), public.drop_leave_reminder() to authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.take_leave_reminders() to service_role;
  end if;
end;
$$;

-- The clock: once a minute, and the function is called only when something is due. The tests have no clock.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('leave-reminders', '* * * * *', $job$
      select net.http_post(url := 'https://mvszvfehmexshvolvwnk.supabase.co/functions/v1/meet-push', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"kind":"due"}'::jsonb)
      where exists (select 1 from public.leave_reminders where at <= now())
    $job$);
    perform cron.schedule('leave-reminders-log', '17 3 * * *', $job$ delete from cron.job_run_details where end_time < now() - interval '2 days' $job$);
  end if;
end;
$$;
