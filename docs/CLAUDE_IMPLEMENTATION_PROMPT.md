# Claude Code Implementation Brief - Any Walks

Repository: `yuraka1/london-walks`
Working branch: `feature/backend-ai-modularisation-plan`
Related plan: `docs/AI_BACKEND_MIGRATION.md`
Provider/deployment research: `docs/RESEARCH_AND_DEPLOYMENT.md`
Security findings: `docs/SECURITY_REVIEW_2026-12-30.md`

Current state and next steps: `docs/STATUS.md`
Guest planning (newer than this brief): `docs/GUEST_FIRST_PLANNING.md`

**State on 30 December 2026:** Priorities 0 to 3, the first slice of the planner and the first steps of the split are done in the branch. Live is Priority 0 only. The rules below stay in force.

## Objective

Implement the documented Any Walks backend-AI and security improvements incrementally, preserving the existing product and UX. Do not perform a broad rewrite. Start with a fresh repository inspection and the highest-priority security issue, then proceed in small, testable changes.

## Mandatory first steps

1. Read the three documents above completely.
2. Inspect the current branch, git status, complete repository tree, Supabase config, migrations, Edge Functions, frontend entry points, PWA/service-worker configuration, tests and CI.
3. Verify every finding in the security review against the current code and database-facing implementation. The review is a snapshot, not proof that the current branch is unchanged.
4. Produce a short implementation plan with exact files, dependencies, tests and any required operator action. Do not change production Supabase configuration or secrets.
5. Before editing, identify how `meet-push` is invoked by scheduled jobs and normal clients. Find the scheduler configuration and current request payloads; do not assume the caller.

## Priority 0 - fix the meet-push unauthenticated due path

Security review finding S1: the deployed `meet-push` Edge Function had `verify_jwt=false`; the `kind === "due"` branch appeared to accept requests without a user JWT and then use the service-role key to call `take_leave_reminders`. This could allow unauthenticated callers to trigger/consume due reminders.

Implement a robust scheduler authentication mechanism without breaking legitimate user-triggered requests:
- Require normal Supabase user authentication for user-originated operations and derive the user identity from a verified token, never from a caller-supplied user ID.
- Require a separate high-entropy scheduler secret for the due-reminder operation, supplied only by the trusted scheduler in a dedicated request header.
- Compare the secret server-side using a constant-time comparison where practical. Never expose it in frontend code, logs, errors, repository files, or client configuration.
- Reject missing/invalid credentials before any privileged RPC or side effect.
- Keep service-role credentials server-side only.
- Validate request method, content type, body size, JSON shape and allowed operation fields. Return generic errors without leaking secrets or internal details.
- Add tests for unauthenticated user calls, missing/invalid scheduler secret, valid scheduler secret, malformed payloads, and normal authenticated user flows.
- Update the scheduler caller/configuration instructions and environment-variable documentation, but do not create or deploy a production secret. If a secret must be configured manually, document the exact Supabase secret name and the exact scheduler header name, and stop before deployment.

Do not simply set `verify_jwt=true` without verifying that the scheduler can authenticate. If a supported scheduler can send a service JWT and the resulting design is safer and simpler, document the trade-off and implement only after verifying its invocation contract.

## Priority 1 - shared-link RPCs

Review `public.open_shared_walk(text)` and `public.open_trip_invite(text)`:
- Confirm token generation uses a cryptographically secure random source and adequate entropy (at least 128 bits).
- Confirm expiry, revocation, rate limiting and minimal response fields.
- Confirm there is no token leakage through logs, analytics, error messages or URLs sent to third parties.
- Add or propose migrations/tests for missing protections.
- Preserve intentional bearer-link access where product requirements need it. Do not revoke anon execution without a tested replacement.

## Priority 2 - SECURITY DEFINER and RLS

- Inventory all SECURITY DEFINER functions and their execute grants, owners, search_path, dynamic SQL and authorization checks.
- For each function, verify that access is scoped to the correct user/trip membership/role and that untrusted parameters cannot bypass authorization.
- Review all RLS-enabled tables, especially the 18 tables reported with no policies in the security snapshot: trips, trip_stops, walk_tickets, trip_crews, trip_people, trip_links, trip_away, trip_ends, trip_guides, meets, meet_answers, push_devices, push_keys, places, places_usage, leave_reminders.
- Build a table-by-table access matrix from actual frontend and Edge Function usage. Determine whether access is intentionally service-role/RPC-only.
- Do not add blanket policies such as `USING (true)`; do not mass-revoke function grants until client dependencies are mapped and tests pass.
- Add two-user isolation tests for reads, writes, RPC calls and shared-link flows.

## Priority 3 - remaining hardening

- Enable and test leaked-password protection only through an explicitly reviewed operational change; document impact on signup/password-reset UX.
- Review why `pg_net` is installed in the public schema and recommend a safe schema placement if supported.
- Harden `nearby-places`: body-size limits, strict coordinate/type validation, per-user throttling, upstream timeouts, safe generic errors and CORS allowlist for approved production domains.
- Verify Google and AI provider keys remain server-side.
- Confirm `push_keys.private_key` is inaccessible to clients and only read by trusted server code.
- Add security tests and operational runbooks.

## Backend AI / Smart Form direction

Follow `docs/AI_BACKEND_MIGRATION.md`:
- Smart Form submits to a Supabase Edge Function such as `plan-trip`.
- The backend validates the caller (Supabase JWT; for guest planning a guest capability, see `docs/GUEST_FIRST_PLANNING.md`), request schema, quota and idempotency.
- Use a provider-neutral adapter; provider keys are Supabase secrets, never browser values.
- Use structured JSON output with runtime schema validation and bounded retries.
- The LLM may interpret preferences, rank candidate places and explain itinerary choices. It must not invent prices, opening hours, ticket availability, travel times or other factual data.
- Use trusted data sources for places, routes, hours and ticket facts. Record source URL, checked-at time and confidence/freshness status.
- Deterministic backend code handles arithmetic, budgets, time zones, opening-hour checks, travel feasibility, affiliate tracking and persistence.
- Keep future `modify-trip` and `revalidate-trip` endpoints consistent with the same contracts.

## Frontend modularisation

The frontend had a large monolithic `index.html`; what has been split since is in `docs/FRONTEND.md`. Split incrementally only after establishing a visual and functional baseline:
1. Extract CSS without changing selectors or visual behaviour.
2. Extract pure JS helpers.
3. Extract API/auth services.
4. Extract feature modules in small slices.
5. Preserve DOM IDs, classes, script execution order, PWA manifest, service-worker scope/cache behaviour, routes, animations and mobile UX.

Do not introduce a framework migration or rewrite the application as part of this work unless separately approved. Do not combine a large frontend refactor with security-sensitive backend changes in one commit.

## Engineering rules

- Work only on the named feature branch. Never push directly to the default branch.
- Never deploy Edge Functions, apply production migrations, change production policies/grants, rotate secrets or alter production auth settings without explicit approval.
- Never put credentials, real tokens, private keys or production data in Git.
- Use migrations for database changes; make them reversible where practical.
- Add/update automated tests and run formatting, lint, type checks and relevant tests.
- Inspect diffs for accidental unrelated changes and secrets.
- Preserve backward compatibility or provide a documented migration path.
- If a required external secret, scheduler setting, provider account or product decision is missing, stop at that boundary and report the exact operator action required.
- Do not claim a security fix is complete until tests demonstrate the relevant attack path is blocked.
- Do not claim a full penetration test or security certification.

## Deliverables

1. A verified findings table: confirmed, not reproduced, already fixed, or requires operator verification.
2. Small, logically separated commits, starting with the meet-push fix.
3. Tests covering each security boundary and relevant existing flows.
4. Updated docs for secrets, scheduler setup, deployment and rollback.
5. A final report listing files changed, tests run/results, remaining risks, manual steps and whether anything was deployed (expected: no production deployment).

## Execution instruction

*Done; kept as the record of how the work was ordered.*

Begin with repository inspection and the meet-push invocation trace. Then implement Priority 0 only, run tests, review the diff and report results. Do not continue into Priority 1+ until Priority 0 is tested and summarized. Keep all changes on the feature branch.
