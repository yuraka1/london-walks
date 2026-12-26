-- A few words from a grown-up with the answer to an idea. Only a new optional column: older app versions keep working.
alter table public.route_suggestions add column if not exists reply text
  check (reply is null or char_length(reply) <= 200);
