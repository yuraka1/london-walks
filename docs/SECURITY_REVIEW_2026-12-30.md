# Any Walks security review

**Date:** 2026-12-30  
**Scope:** Supabase project `mvszvfehmexshvolvwnk`, current active Edge Functions, public-schema RLS/policies and selected database functions. Repository source search was also attempted, but GitHub code search returned no matches for the tested terms; therefore this is not a complete source-code secret scan or penetration test.

> **Kept as written.** This is the state on the morning of 30 December 2026, before anything was changed. What became of each finding is in [SECURITY_FINDINGS.md](SECURITY_FINDINGS.md), what is live in [STATUS.md](STATUS.md). The numbers below have changed since.

## Executive summary

**Overall status: not ready for a public launch until the high-priority items below are addressed.**

No confirmed credential leak was found in the limited repository search, and no secret values were read or exposed. The Supabase security advisor currently reports:
- 2 SECURITY DEFINER functions callable by `anon`.
- 63 SECURITY DEFINER functions callable by `authenticated`.
- Leaked-password protection disabled.
- 18 RLS-enabled tables with no policies.
- `pg_net` installed in the `public` schema.

The first item is not automatically a vulnerability: the two anonymous functions are token-based public share/invite lookups. Their token entropy, expiry/revocation and rate limiting must be verified. The 63 authenticated SECURITY DEFINER warnings are not proof of exploitable access; each function needs review of its caller checks and intended grants.

## Confirmed high-priority findings

### S1 - unauthenticated trigger path in `meet-push`

**Evidence:** Active Edge Function `meet-push` has `verify_jwt=false`. Its source explicitly accepts `body.kind === "due"` without requiring a user JWT, then invokes `rpc/take_leave_reminders` using the service-role key. The function comment says this path is intended for a database clock/scheduled invocation, but no cron-specific secret or signature is checked in the function.

**Impact:** Anyone able to call the public function can attempt to trigger due reminders before the intended schedule. The database deletes due reminders when taking them, so an unauthorised caller may consume reminders and cause premature push delivery. This is an availability/integrity issue for reminders, not evidence of arbitrary database access.

**Fix:** Require a separate high-entropy scheduler secret in a header for `kind=due`, compare it server-side, and configure the scheduled caller to send it. Keep normal user-triggered calls authenticated. Consider making the function require JWT and using a separately authenticated scheduler path if supported. Do not put the scheduler secret in the browser. Add request body size limits and strict schema validation.

### S2 - public SECURITY DEFINER share/invite RPCs need token hardening review

**Evidence:** `public.open_shared_walk(text)` and `public.open_trip_invite(text)` are SECURITY DEFINER and executable by `anon`. Both require a 32-character token. `open_shared_walk` returns shared route content; `open_trip_invite` returns trip title/dates/inviter and, for signed-in users, additional trip information.

**Impact:** These functions intentionally enable bearer-link access. A leaked or guessed token may expose the associated share/invite data. Current function definitions do not show expiry, revocation, or attempt throttling in the query itself.

**Fix:** Verify token generation uses a cryptographically secure random source with at least 128 bits of entropy; verify database columns have unique constraints; add expiry/revocation checks; throttle repeated invalid token attempts at the API/edge layer; return the minimum necessary fields. Ensure tokens are not written to analytics or application logs. Keep anonymous execution only if public share links are a product requirement.

## Other findings and observations

### S3 - Edge Functions disable platform JWT verification

Both active functions (`nearby-places`, `meet-push`) have `verify_jwt=false`.

- `nearby-places` manually validates the bearer token against `/auth/v1/user` before reserving Google Places quota and making upstream calls. This is a positive control, but platform JWT verification should be enabled if compatible with the current client/session flow, or the manual check should remain explicitly tested.
- `meet-push` manually validates user requests, but its due-reminder branch is not authenticated (S1).

### S4 - RLS enabled but no policies on 18 tables

Advisor reports 18 affected tables, including `trips`, `trip_stops`, `walk_tickets`, `trip_crews`, `trip_people`, `trip_links`, `trip_away`, `trip_ends`, `trip_guides`, `meets`, `meet_answers`, `push_devices`, `push_keys`, `places`, `places_usage` and `leave_reminders`.

**Interpretation:** RLS enabled with no policies generally means ordinary API roles cannot access those rows directly. This may be intentional where access is mediated by SECURITY DEFINER RPCs or service-role Edge Functions. It is not automatically a data leak. However, the design is hard to audit and depends heavily on those privileged functions being correct.

**Fix:** Build a table-by-table access matrix (anon, authenticated owner, family member, trip crew, service role). Add explicit policies where direct client access is intended; otherwise revoke unnecessary table privileges and document the service-only/RPC-only design. Do not add blanket `USING (true)` policies to silence the advisor.

### S5 - SECURITY DEFINER functions and search_path

The advisor flags 63 SECURITY DEFINER functions callable by authenticated users. A sample review found several functions explicitly set `search_path` to `public`; `reserve_places_requests` uses an empty search_path and schema-qualified objects.

**Fix:** Review all SECURITY DEFINER functions for:
- Explicit safe search_path (prefer empty path and schema-qualified references where practical).
- Caller identity and ownership checks inside the function.
- No trusting user-supplied user IDs where `auth.uid()` should be authoritative.
- Least-privilege EXECUTE grants.
- No dynamic SQL without safe identifier/value handling.
- Correct handling of deleted/inactive family and trip membership.

Do not mass-revoke EXECUTE from all 63 functions: that could break core app flows. Change grants only after mapping actual client call sites and testing.

### S6 - Leaked password protection disabled

Enable Supabase Auth leaked-password protection. Confirm the setting and user-facing sign-up/reset behaviour after changing it.

### S7 - `nearby-places` input and upstream error handling

Positive controls:
- It checks the bearer token against Supabase Auth.
- It uses a server-side Google API key.
- It validates coordinate ranges and caps points, radius, types and custom query length.
- It reserves usage before paid Google calls.

Improvements:
- Reject oversized request bodies before JSON parsing.
- Strictly validate each point and included type against an allowlist.
- Avoid returning raw Google error messages/status details to the browser; log a safe correlation ID and return a generic upstream error.
- Add per-user throttling in addition to the project-wide daily/monthly reservation counter.
- Confirm timeout and cancellation behaviour for upstream fetches.
- Verify CORS allowlist when changing from GitHub Pages to a custom domain. Current origin is hard-coded to `https://yuraka1.github.io`.

### S8 - Web Push key handling

`meet-push` uses the service-role key server-side and reads `push_keys.private_key` from the database. The `push_keys` table has RLS enabled and no policies, which is a sensible default for a service-only secret. Confirm no other path exposes this table or its private key. The public VAPID key may be returned to authenticated clients; the private key must never be returned.

### S9 - `pg_net` in public schema

Advisor reports `pg_net` installed in `public`. Review whether it is needed and move it to a dedicated extensions schema if supported by the extension and current dependencies. Treat as hardening, not an immediate confirmed exploit.

## Metrics from the live project

- Project status: ACTIVE_HEALTHY, region eu-west-2.
- Public-schema RLS-enabled tables: 37.
- RLS-enabled tables without policies: 18.
- Public-schema policies: 50.
- SECURITY DEFINER functions: 78.
- Advisor-reported SECURITY DEFINER functions executable by authenticated: 63.
- Advisor-reported SECURITY DEFINER functions executable by anon: 2.
- Active Edge Functions: 2; both currently have platform `verify_jwt=false`.

## Recommended remediation order

**P0 before public beta**
1. Protect the `meet-push` due-reminder path with a scheduler secret / authenticated scheduler.
2. Review and harden public share/invite tokens: entropy, expiry, revocation, rate limiting and minimal response.
3. Audit all 63 authenticated SECURITY DEFINER functions for caller/ownership checks and safe search_path.
4. Verify RLS access matrix for trip/family/route/ticket data, including cross-user negative tests.
5. Confirm no service-role, Google, VAPID private or future AI keys are present in frontend source, git history or client network payloads.

**P1 before wider launch**
6. Enable leaked-password protection.
7. Add request size limits, per-user throttles, generic upstream errors and timeouts to Edge Functions.
8. Confirm CORS and Auth redirect allowlists for production and preview domains.
9. Review logs for accidental token, location, invite or push endpoint exposure; set retention appropriately.
10. Move `pg_net` out of public if feasible and regression-test dependent jobs.

## Required tests

- Anonymous request to `meet-push` with `kind=due` is rejected without the scheduler secret.
- Valid scheduler request delivers due reminders once; replay does not duplicate or prematurely consume future reminders.
- Invalid, expired, revoked and random share/invite tokens reveal no data.
- User A cannot read/update/delete User B's private trips, route stops, tickets, profiles or tracking points.
- A non-family user cannot read family-only data.
- A trip member cannot perform owner-only operations.
- Direct REST access to service-only tables is denied.
- No service-role or provider secret appears in browser assets, source maps, logs or Git history.
- Rate-limit tests show one user cannot exhaust all shared Google Places quota.
- Existing family, route-sharing, ticket, map, push and PWA flows continue to work.

## Limitations

This review used Supabase's live security advisor, database catalog metadata/function definitions, active Edge Function source and limited GitHub code searches. It did not perform authenticated multi-user penetration tests, inspect every function body, scan every commit/blob for secrets, test browser runtime/network behaviour, or verify provider-side configuration. Findings are therefore a focused security review, not a formal penetration test or certification.

No production database policies, grants, functions, secrets or Edge Functions were changed during this review.
