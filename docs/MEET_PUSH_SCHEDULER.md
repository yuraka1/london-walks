# The clock of `meet-push`: set-up, change of the secret, way back

**Status (2026-12-30):** live. The secret stands in both places, the migration and version 4 of the function are in production.
Checked there with pg_net: `due` without a secret and with a wrong one 401, a request with an extra field 400, the public key without a session 401,
`due` from the clock 200. **Still open:** nobody has seen a reminder arrive on a real phone with the new version yet.
Exposed schemas are only `public` and `graphql_public` (seen in the Dashboard on the same day).

## Who calls the function

| Caller | Request | Proof |
| --- | --- | --- |
| The app (`askPush` in `assets/js/services/cloud.js`) | `{"ask":"key"}`, `{"kind":"call","meet":"<uuid>"}`, `{"kind":"lost","meet":"<uuid>"}` | `Authorization: Bearer <session of the person>`; the function asks Supabase Auth who it is |
| pg_cron job `leave-reminders`, once a minute through pg_net, only when a reminder is due | `{"kind":"due"}` | header `x-scheduler-secret` |

Anything else is refused before the service-role key is used: other fields, another content type (415), more than 1024 bytes (413),
broken JSON (400), no or wrong proof (401). A signed-in person cannot send `due`, and the secret does not open the requests of people.

## Names

| What | Name | Where |
| --- | --- | --- |
| Secret of the Edge Function | `MEET_PUSH_SCHEDULER_SECRET` | Supabase → Edge Functions → Secrets |
| The same value for the clock | `meet_push_scheduler_secret` | Supabase → Vault |
| Header | `x-scheduler-secret` | sent by the job, never by a browser |

At least 32 characters. Never in Git, in the app, in chat or in a ticket. The job reads it from the Vault at each run,
so it is not in `cron.job` nor in `cron.job_run_details`.

## Set-up, in this order

Each step works together with the old version of the next one, so no reminder is lost.

1. Make a value on your own computer: `openssl rand -hex 32`.
2. Put it into the function secrets as `MEET_PUSH_SCHEDULER_SECRET`.
3. Put the same value into the Vault as `meet_push_scheduler_secret` (Dashboard → Vault → New secret).
4. Apply `supabase/migrations/20261230143945_push_scheduler_secret.sql`. It replaces the job `leave-reminders`.
   Without the Vault secret it stops with an error and changes nothing. The old function ignores the new header.
5. Deploy `meet-push` with all three files (`index.ts`, `guard.ts`, `webpush.ts`) and **keep `verify_jwt` off** (`--no-verify-jwt`).
6. Check:
   - `curl -i -X POST https://<project>.supabase.co/functions/v1/meet-push -H 'Content-Type: application/json' -d '{"kind":"due"}'` answers **401**.
   - Set a reminder a few minutes ahead in the app: it arrives once, and `select status_code from net._http_response order by created desc limit 5;` shows 200.
   - Call the others with "Meet here": it still arrives.

If step 5 comes before 2 or 4, the function answers 401 to the clock and reminders do not arrive. They are not lost at once:
a reminder stays in the table until it is taken, but one more than 30 minutes late is thrown away instead of being sent.

## Change of the secret

Set the new value in the function secrets and right after it in the Vault. In between the clock gets 401 and tries again a minute later.

## Way back

- The clock does not get through (401 in `net._http_response`): the two values differ. Put the same value in both places again.
- The function itself is at fault: deploy the previous version. The job may stay as it is, its extra header is ignored.
  **This opens S1 again**, so it is for a short time only.
- To stop reminders altogether: `select cron.unschedule('leave-reminders');`

## Why not `verify_jwt = true`

- The platform check also accepts the anonymous JWT key, which is public. It would not have closed S1.
- The clock would need a JWT that the function can tell from a public one. That is the service-role key: far more power than
  this one request needs, lying in the database. A separate secret can only send what is due anyway, and is changed on its own.
- Supabase documents pg_cron + pg_net + Vault for this, and `verify_jwt` off when a function checks callers itself:
  https://supabase.com/docs/guides/functions/schedule-functions

So the setting stays off on purpose, and the function checks every caller. The tests are in `tests/push-auth.mjs`.

## What remains

- pg_net keeps a request, with its headers, in `net.http_request_queue` until it is sent. On this project the roles `anon` and
  `authenticated` hold `SELECT` on that table (read on 2026-12-30). It is out of reach as long as the schema `net` is not among
  **Integrations → Data API → Settings → Exposed schemas**. Never add `net` or `vault` there.
- There is no limit on how often a stranger may knock; each knock costs one refused call of the function and touches no data.
