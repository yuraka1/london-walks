-- The clock proves to the function meet-push that it is the clock: it sends a secret, read from the Vault at each run.
-- The secret itself is never in a file, in the command of the job or in its log. Set-up, change and way back: docs/MEET_PUSH_SCHEDULER.md.
-- Where there is no clock, no Vault or no pg_net (the tests), nothing happens. Without the secret this stops and changes nothing.
do $$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regclass('vault.decrypted_secrets') is null or to_regnamespace('net') is null then return; end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'meet_push_scheduler_secret' and char_length(decrypted_secret) >= 32) then
    raise exception 'Put the secret meet_push_scheduler_secret (32 characters or more) into the Vault first: docs/MEET_PUSH_SCHEDULER.md';
  end if;
  perform cron.schedule('leave-reminders', '* * * * *', $job$
    select net.http_post(url := 'https://mvszvfehmexshvolvwnk.supabase.co/functions/v1/meet-push', headers := jsonb_build_object('Content-Type', 'application/json', 'x-scheduler-secret', s.decrypted_secret), body := '{"kind":"due"}'::jsonb)
    from vault.decrypted_secrets s
    where s.name = 'meet_push_scheduler_secret' and exists (select 1 from public.leave_reminders where at <= now())
  $job$);
end;
$$;
