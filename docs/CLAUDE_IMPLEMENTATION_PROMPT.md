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


## Product and business ownership - mandatory working model

This project uses a two-role operating model:

### ChatGPT - business, product and requirements lead
ChatGPT owns the business and product direction. It is responsible for:
- Product vision, target customers, positioning, business model and monetisation strategy.
- Prioritising the roadmap and deciding what should be built, for whom and why.
- Defining user journeys, product behaviour, business rules, content/creator economics and trust requirements.
- Writing implementation-ready requirements, acceptance criteria, edge cases and success metrics.
- Reviewing Claude's implementation against the approved requirements and identifying gaps or unintended product changes.

### Claude - engineering and implementation owner
Claude owns technical investigation and implementation within the approved scope:
- Inspect the repository and existing production-facing architecture before proposing code changes.
- Recommend technical approaches, identify risks, estimate dependencies and explain trade-offs.
- Implement approved requirements, tests, migrations and documentation on the assigned feature branch.
- Report what changed, what was tested, what remains incomplete and any decisions that require product input.

### Decision and change-control rules
- Claude must not independently redefine product strategy, target audience, pricing, creator royalty economics, eligibility rules, UX flows or roadmap priorities. If implementation requires one of these decisions, present concise options, implications and a recommendation, then stop for product approval.
- Claude may make routine engineering decisions that do not change product behaviour or commercial terms. Record material decisions in the PR.
- If a product requirement is ambiguous, do not silently guess. State the ambiguity and ask for a decision. Safe, reversible technical assumptions may be made only when clearly documented.
- ChatGPT's approved requirements and acceptance criteria are the source of truth for product scope. Repository docs are the source of truth for current implementation status and technical contracts; flag conflicts rather than silently choosing one.
- Do not treat a request to investigate or prepare a plan as approval to implement, merge, deploy, change production data, or alter production configuration.
- Work in small, reviewable increments. Before implementation, provide a short plan and acceptance criteria. After implementation, provide evidence against each criterion, tests, changed files, known limitations and a clear request for the next approval.
- Keep business/product requirements separate from implementation detail. Update the relevant product/architecture docs when an approved decision changes, and keep this brief aligned.

The intended workflow is: **ChatGPT defines the business outcome and acceptance criteria -> Claude investigates and implements -> ChatGPT reviews against the requirements -> user approves any material business decision or production action.**

## Immediate production-facing app incident - startup ReferenceError

> **Result, 30 December 2026: cause found and fixed in this branch (version 127), not live yet.** Live is version 123 from `main`, where the error comes in exactly these words with line 533.
>
> - **What happened.** Somebody who has the app on the phone opened an address of the site that does not exist yet, most likely `/creators/`: its pull request was opened at 17:04, the report came at 17:09, and the address gives 404. The service worker of the app answers *every* page of the site that is not found with the stored page of the app. There the page looks for its files beside itself, in `/creators/lib/` and `/creators/icon-192.png`, and finds none. Done again with the files of version 123 this gives the same screen: sign-in, the missing icon, the error with line 533. The app at its own address starts without an error, also with walks kept on the phone.
> - **Call path.** `lib/leaflet.js` is missing, so the one large script stops at `L.map(...)` with `L is not defined`, before the line `let dayPlan`. Functions exist by then, so the next event calls `render` or `isAhead`, then `inDay`, `hasDays`, and that reads `dayPlan` too early. The page showed only the last error, so the first one was hidden. Line 498 is where `hasDays` stood in version 94: that phone had an older version.
> - **The icon** itself is right: file, sizes and manifest were checked.
> - **Second way to the same error:** a damaged list of stops (`lw-stops`) on the phone.
> - **Fix.** The service worker gives the page of the app only at the address of the app. A missing file is said once, in plain words, with "Try again"; sign-in is not offered to half an app. The first error is shown, not the last. A damaged list is put aside under `lw-stops-damaged` and the app starts. Nothing on the phone is reset.
> - **Order of publishing.** Version 127 has to go live some days before any other page of the site ([tried](PLAN_Q1_Q2.md#7-page-for-creators-exact-changes)). Version 123 would store such a page in place of the app and open it when there is no connection.
> - **Shown by** `tests/t85.js`: first visit, returning visit, four missing files, another address of the site, no connection, damaged data under every key the app keeps, icons. A real iPhone was not tried.

A user has reported that the published GitHub Pages app displays the Google sign-in gate together with:

`JavaScript error: ReferenceError: Cannot access 'dayPlan' before initialization`

The reported source line changed between screenshots (498, then 533), so do not treat the displayed line number as a stable root-cause locator. The app also shows a broken/missing brand icon.

Investigate this as a separate, high-priority startup regression. Do not assume that the login gate itself is password protection or that the guest-first feature is already implemented.

Required investigation:
1. Establish exactly which commit/ref is currently published by GitHub Pages and compare it with the intended feature branch. Do not assume that changes on a feature branch are live.
2. Reproduce the error using the actual published build and the current feature branch. Inspect the complete script/module loading order and all top-level initialisers and callbacks that can run during startup.
3. Trace every read/write of `dayPlan`, its declaration and the functions invoked before and during initialisation. Identify the actual temporal-dead-zone access and explain the call sequence. A line-number-only change, moving declarations blindly, wrapping the error, or suppressing the error message is not an acceptable fix.
4. Check whether modular scripts are loaded in the required order and whether any feature initialises before its dependencies. Preserve existing data and backwards compatibility with localStorage.
5. Investigate the missing icon separately: verify the referenced asset path, file existence, file format, dimensions, manifest references and deployed URL. Do not replace the brand asset with an emoji, generic placeholder or newly invented logo.
6. Add a regression test or a repeatable browser smoke test that loads the app from a clean state and with existing localStorage data. Confirm that startup completes without uncaught exceptions and that the brand icon loads.
7. Check the actual published build after an approved deployment. Until deployment is explicitly approved, report the fix as branch-only and do not claim the live site is fixed.

Acceptance criteria:
- Root cause and exact call path for the `dayPlan` temporal-dead-zone error are documented.
- App starts without the ReferenceError in clean and returning-user browser states.
- Existing trips/localStorage data remain readable and are not reset as a workaround.
- The correct Any Walks icon loads in the app and PWA metadata.
- Relevant automated tests and a browser smoke test pass.
- No production deployment, migration, auth setting or secret change is made without explicit approval.

## Execution instruction

*Done; kept as the record of how the work was ordered.*

Begin with repository inspection and the meet-push invocation trace. Then implement Priority 0 only, run tests, review the diff and report results. Do not continue into Priority 1+ until Priority 0 is tested and summarized. Keep all changes on the feature branch.
