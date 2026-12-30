# Any Walks: guest-first planning and account-based persistence

**Status:** product / architecture requirement. What is built: [STATUS.md](STATUS.md#guest-first)  
**Date:** 2026-12-30  
**Scope:** Smart Form, trip planning, AI generation, recalculation, route sharing and persistence.

## Product decision

Any Walks must support a complete guest planning journey without requiring account creation or sign-in. Authentication is required when a user wants durable account-based storage, cross-device synchronisation, ownership or collaborative editing.

Do not put a sign-in wall in front of the core planning experience.

## Guest capabilities

A guest should be able to:
- Open a shared public route using its valid share link.
- Complete the Smart Form and generate an itinerary.
- Calculate / recalculate day plans, timings, distances, transfers and transport options.
- Estimate ticket and activity costs and calculate trip budgets.
- Discover restaurants and activities.
- Ask AI to modify an itinerary and recalculate affected parts.
- View and use the resulting itinerary during the current guest session.
- Follow disclosed affiliate links to third-party booking providers.

Clearly label estimates and time-sensitive facts. Prices, opening hours, availability, transport times and cancellation terms must be grounded in provider data and carry source / checked-at metadata where applicable. Deterministic calculations (money totals, durations, limits and arithmetic) must be performed by backend code, not trusted to the LLM.

## Authentication boundary

Authentication is required for:
- Saving a trip durably to the user's account.
- Cross-device access and synchronisation.
- Creating and managing private trips.
- Editing a trip owned by another user, except where explicit collaboration permissions allow it.
- Collaborative trip membership and owner/member actions.

When a guest chooses Save, prompt them to sign in or create an account, then securely claim / transfer the guest trip into their account. Preserve the generated itinerary and relevant user choices through this flow. Do not require the guest to repeat the Smart Form.

## Guest session and persistence

- Issue an opaque, cryptographically random guest session / trip capability with sufficient entropy.
- Keep guest capabilities short-lived and scoped to the minimum required operations and trip.
- Do not treat a client-supplied trip ID as authorisation.
- Do not expose service-role or provider secrets to the browser.
- Store guest trip state only as long as needed for the session and the save/claim flow; define retention and cleanup.
- Apply request-size limits, per-session and per-IP abuse controls, AI generation quotas, rate limits and provider spend limits.
- Use idempotency for generation and save/claim operations to prevent duplicate spend or duplicate trips.
- Avoid collecting children's names or exact birth dates; use group composition counts where possible.
- Ensure guest access cannot read private trips, other guests' trips or privileged tables.

## Quotas and product tiers

Guest access is not unlimited AI access. Define configurable guest quotas for generation and AI modifications, with abuse protection. Authenticated accounts may receive higher quotas depending on the product plan. Keep quota values configurable and do not hard-code unvalidated commercial assumptions into the architecture.

Simple deterministic calculations should not consume AI tokens. Cache safe, reusable provider results where licensing and freshness rules permit.

Do not implement subscriptions or paid tiers as part of this requirement unless separately approved. This document defines the guest/authentication boundary, not final pricing.

## Shared route access

Opening a valid public shared route should not require sign-in. The share token is a bearer capability: generate it using a cryptographically secure random source, store/compare it safely, and support expiry, revocation and rate limiting. Return only the minimum fields needed to render the shared route.

> **Decided on 30 December 2026, not built:** sharing a walk and inviting to a trip have rules of their own. A walk: public, read-only, one year, without the sender's name unless wanted. An invitation: for one person, used once, always with a yes of the organiser, and next to nothing is shown before signing in. Rules: [QUESTIONS.md](QUESTIONS.md#q1-sharing-a-walk-and-inviting-somebody-along-are-two-different-things), design: [DESIGN_INVITES.md](DESIGN_INVITES.md).

> **Open since 30 December 2026:** credits for audio belong to a family, so somebody without an account has none. What a guest hears is question M in [Q3](QUESTIONS.md#q3-family-audio-and-credits). The decision above stays as it is.

A public shared route is read-only by default. Editing, saving a personal copy or joining a collaborative trip must use the relevant authenticated flow and explicit permissions.

## API and implementation requirements

- Separate guest planning authorisation from authenticated account ownership.
- Do not simply remove JWT checks from existing authenticated endpoints.
- Implement guest operations through explicitly designed and narrowly scoped endpoints / capabilities.
- Keep AI provider calls server-side.
- Validate all guest input and model output server-side.
- Apply deterministic backend calculations and factual provider validation.
- On sign-in, atomically claim the guest trip for the authenticated user after validating the guest capability; invalidate or rotate the guest capability after successful claim.
- Test that a guest cannot claim another guest's trip, claim the same trip twice, or access a trip after its capability expires or is revoked.
- Preserve existing authenticated user flows and existing shared-link behaviour.

## Required acceptance tests

1. A guest can generate a plan without a Supabase user session.
2. A guest can modify and recalculate that plan within configured quotas.
3. A guest can use deterministic budget / time calculations without consuming AI quota.
4. A guest can open a valid public shared route without signing in.
5. An invalid, expired or revoked guest/share token reveals no trip data.
6. A guest cannot access another guest's or a private account trip.
7. A guest cannot use a client-supplied user ID to read or write account data.
8. Save prompts for authentication and preserves the guest's plan through sign-in.
9. Successful claim associates the trip with the authenticated user exactly once and invalidates the guest capability.
10. Existing authenticated trip, family, sharing, ticket, map and PWA flows continue to work.
11. Quotas, rate limits, idempotency and provider spend controls are tested.
12. No provider key, service-role key or privileged credential is exposed to the browser.

## Implementation sequencing

This is an architecture and product requirement, not an instruction to interrupt an active security remediation task.

1. Finish and review the current Priority 0 security work first.
2. During backend AI planning, design guest planning and account persistence together; do not assume every planner request has an authenticated user.
3. Implement a minimal guest vertical slice with explicit capability security, quotas and tests.
4. Add sign-in / claim flow for durable persistence.
5. Add collaboration only after owner/member permissions and share-token security are verified.

Do not deploy or change production Supabase settings, secrets, policies or database state without explicit approval.

## Proposal for the technical design

*Not decided and not built. It fills in how the requirements above could be met with what is there.*

**What there is to build on.** "Save a copy" of a shared walk already does it on a small scale: the walk waits on the phone (`lw-shared-copy`), the person signs in, and it is saved with the usual functions. The answers of the form also lie on the phone (`lw-new-walk`). Neither is ever on a server before signing in.

**Three ways to know a guest:**

| Way | For | Against |
|---|---|---|
| A. The plan stays on the phone. The server gets only a signed pass that says "a guest, until then", and forgets the plan once it is given back | Nothing of a guest is stored, so there is no guest trip to steal, to clean up or to take over twice. Works without a connection | Another phone does not have the plan before signing in. A cleared browser loses it |
| B. Anonymous accounts of Supabase, turned into real ones by linking Google | Ready-made; the number of the person stays the same when the account becomes a real one | They have the role `authenticated`: all 67 functions and all policies would be open to anybody without an account. Every one would need a second look and most a new check |
| C. Guest trips on the server with a pass for each, as the text above describes | A guest could open the plan on another phone | New tables, functions, cleaning up and a takeover to protect, for a plan that nobody has asked to keep |

**Suggested: A.** The "guest trip" to be claimed is then the one on the phone, and taking it over is an ordinary save by a signed-in person. This reads two sentences above more simply than they are written: there is no trip on the server that must be bound to a pass, and nothing to invalidate after the save. So it needs the word of the owner.

For A:

1. **Page, without the server.** The app opens without an account. What needs one (family, trips with friends, sending links, shared tickets, search through Google) says so at the place where it is used. Save asks to sign in, the plan and the form wait on the phone and are there afterwards.
2. **Exactly once.** The save carries a number made up on the phone, and the database refuses the second walk with the same number. Today a save has no such number.
3. **An account without a family.** Walks are saved into a family, so the first save has to make one.
4. **Pass for search and planner.** A function gives out a random pass that lives for some hours; the database keeps only its fingerprint, the end and what was used. `plan-trip` and `nearby-places` take either a session or a pass, as two separate checks. `ai_runs` and `places_usage_people` count by person today and would need a second column for the pass.
5. **Limits.** A share of the limits of their own for all guests together, so that they can never use up what signed-in people have. New passes are limited by address. The numbers are settings, not code.
6. **Order.** The migrations in [RUNBOOK.md](RUNBOOK.md) go live first.
