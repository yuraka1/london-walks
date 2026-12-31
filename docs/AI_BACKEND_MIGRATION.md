# Any Walks: Backend AI migration and frontend modularisation

**Status:** implementation hand-off / approved technical direction  
**Date:** 2026-12-30  
**Audience:** Claude and any engineer continuing this work  
**Built since then:** the app asks everything through the function `ai-task`, see [AI_TASKS.md](AI_TASKS.md). Tours and stories of guides, which this plan does not know: [GUIDE_CONTENT.md](GUIDE_CONTENT.md). The order of work now: [ROADMAP.md](ROADMAP.md). Tests never ask a live AI: [AI_TESTING.md](AI_TESTING.md).  
**What is built:** [STATUS.md](STATUS.md); the first slice is described in [PLAN_TRIP.md](PLAN_TRIP.md).  
**Signing in:** where this plan asks for a user session, [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md) is the newer decision: a verified guest may plan too, an account is needed to save.  
**Product decision:** Smart Form is the primary trip-entry UX. AI runs server-side; the browser must never call an LLM provider directly.

## 1. Goal

Replace any user-facing, client-side AI / copy-paste-to-ChatGPT workflow with a secure backend AI planner. The user completes a structured Smart Form; Any Walks returns a usable itinerary covering attractions, tickets, prices, budget, restaurants and transport.

Preserve the existing Any Walks visual design, navigation, PWA behaviour, route screens, map interactions and existing data. This is an incremental refactor, not a redesign or framework rewrite.

## 2. Repository observations (verified during hand-off)

*Snapshot from before the work started. Since then `index.html` has been split ([FRONTEND.md](FRONTEND.md)), and `nearby-places` in this branch has a list of allowed pages and limits, which are not live yet ([STATUS.md](STATUS.md)).*

- Repository: `yuraka1/london-walks`, default branch observed as `main`.
- Main frontend entry is `index.html`; it is a very large monolithic HTML file (previous repository audit measured it at roughly 873 KB).
- The opening of `index.html` contains extensive inline CSS and the app shell. The app has a carefully tuned mobile-first UX; preserve it.
- No root `package.json` was found at the time of inspection. Do not assume a Node build pipeline exists.
- Supabase Edge Function `supabase/functions/nearby-places/index.ts` exists. It checks a bearer token against Supabase Auth and reads the Google Maps key from Supabase secrets. Its CORS allow-origin is currently hard-coded to `https://yuraka1.github.io`; revisit this when adding a custom domain.
- Existing app/data capabilities should be reused. Before adding tables, inspect the live schema and migrations; avoid duplicating existing trips, route stops, guides, crew/family or ticket concepts.
- A prior project audit found a `nearby-places` daily/monthly usage cap. Verify current code and provider quotas before relying on it.
- This document does not claim that a backend AI planner has already been implemented. It defines the implementation contract and safe sequence.

## 3. Target architecture

```
Smart Form (browser)
    |
    | POST /functions/v1/plan-trip
    | verified caller (today: Supabase session; planned: also a guest pass) + validated form payload
    v
Supabase Edge Function: plan-trip
    |
    +-- validate input, auth, limits, idempotency
    +-- load reusable trip / destination context from Supabase
    +-- call provider adapter (LLM key stays in server secrets)
    +-- call factual data adapters as required
    +-- validate and normalise structured output
    +-- calculate totals in deterministic code
    +-- give the plan back; saving is a step of its own, by a signed-in person
    v
Structured itinerary returned to existing Any Walks UI
```

### Responsibilities

**LLM**
- Interpret interests and constraints from Smart Form.
- Select and rank candidate places returned by data tools.
- Arrange a feasible day plan and explain trade-offs.
- Suggest restaurant categories / candidates.
- Produce a schema-conforming itinerary and propose alternatives.

**Deterministic backend**
- Authentication, authorisation, quotas, input validation and rate limiting.
- Currency arithmetic, subtotals, totals and budget checks.
- Time-zone handling, opening-hours checks and travel-time validation.
- Source URLs, freshness timestamps and confidence labels.
- Affiliate URL generation/tracking and persistence.
- Reject unsupported factual claims; never treat model-generated prices/hours as verified.

**Data providers**
- Places and business details: existing Google Places integration where licensed and suitable.
- Routes / transit: a routing provider adapter; do not assume Google Maps API coverage or price is free.
- Tickets: official attraction sources and approved affiliate partners. Treat provider prices/availability as time-sensitive.
- Restaurants: Places data for candidates, with opening hours and distance revalidated.
- Keep all provider adapters replaceable.

## 3A. Activities / ticket provider abstraction

Treat Viator as the first candidate activities and experiences provider, not as a dependency of the planner's core business logic. The application must be able to add, replace or combine providers without changing the Smart Form, itinerary schema or user-facing booking flow.

Introduce a provider-neutral activities interface at the backend boundary. Keep the first implementation deliberately small: define the contract and implement only the provider that has actually been approved and whose API / affiliate access has been obtained. Do not build speculative integrations for multiple providers.

The abstraction should support, where available from the provider:
- Search by destination / geographic area, date, party composition and relevant filters.
- Normalised activity data: provider ID, title, description, images, location / coordinates, duration, category, language, rating / review metadata, price and currency.
- Availability and cancellation information with explicit source and checked-at timestamp.
- A provider-specific product URL and a tracked affiliate URL where the partner programme permits it.
- Clear distinction between live provider facts, estimates and unavailable fields.

Keep provider-specific payloads and identifiers in the adapter boundary. Map results into a versioned Any Walks internal activity / offer model before the planner or frontend consumes them. Do not let the LLM invent, modify or verify provider prices, availability, cancellation terms, ratings or URLs. The backend should calculate totals and apply deterministic validation.

The initial Viator integration should prefer an affiliate/API flow that sends the traveller to Viator to complete the booking, unless a more integrated booking capability is explicitly approved and available to the account. Do not assume that API access, commercial terms or a particular commission rate are guaranteed. Record partner attribution requirements and disclose affiliate relationships to users. Commercial ranking must not silently override relevance or user benefit.

Keep the boundary open for later providers such as GetYourGuide and Tiqets, but add them only after validating demand and access. Avoid a generic multi-provider orchestration platform until a second provider is genuinely needed.

## 4. Smart Form contract

The form should collect only what materially changes the itinerary:

- destination (required)
- dates / number of days (required)
- group composition (adult / child counts; avoid storing children's names or exact birth dates)
- interests (multi-select)
- budget + currency + what budget includes
- pace / walking tolerance
- food preferences and accessibility requirements (optional)
- accommodation / start point and preferred finish point (optional; do not require precise home location)

Use a versioned request contract, e.g. `schemaVersion: 1`. Validate server-side and cap string lengths, arrays, dates, group size and budget. Never trust client-calculated prices or totals.

## 5. AI provider adapter

Create a provider-neutral interface, for example:

```ts
type PlannerRequest = {
  schemaVersion: 1;
  task: "initial_plan" | "modify_plan" | "revalidate";
  tripId?: string;
  preferences: TripPreferences;
  currentItinerary?: Itinerary;
  changeRequest?: string;
};

interface AIProvider {
  generateItinerary(input: PlannerRequest): Promise<PlannerResult>;
}
```

Initial providers may include Groq or OpenRouter for evaluation, with a paid provider as an optional fallback. Provider names and model IDs must be environment configuration, not hard-coded into product logic. Do not promise free-tier availability or production SLAs. Add timeouts, bounded retries, token/output limits and a per-trip generation budget.

Secrets belong in Supabase Edge Function secrets only (`GROQ_API_KEY`, `OPENROUTER_API_KEY`). Never put provider keys in HTML, JavaScript bundles, local storage or public GitHub files.

## 6. Output schema and validation

*The shape as built stands in `supabase/functions/plan-trip/plan.ts`; [PLAN_TRIP.md](PLAN_TRIP.md) says where and why it differs from this suggestion.*

Return structured JSON, not free-form prose. Suggested top-level shape:

```ts
type Itinerary = {
  schemaVersion: 1;
  destination: { name: string; country: string };
  days: Array<{
    date?: string;
    title: string;
    stops: Array<{
      id: string;
      kind: "attraction" | "restaurant" | "transport" | "break";
      name: string;
      startTime?: string;
      durationMinutes?: number;
      coordinates?: { lat: number; lng: number };
      estimatedCost?: { amount: number; currency: string; per: "person" | "group" };
      source?: { url: string; checkedAt: string; status: "verified" | "estimated" | "unverified" };
      notes?: string;
    }>;
  }>;
  budget: {
    currency: string;
    estimatedTotal: number;
    categories: Record<string, number>;
    status: "within_budget" | "over_budget" | "incomplete";
  };
  assumptions: string[];
};
```

Validate with a runtime schema (Zod or a small equivalent compatible with the chosen Deno runtime). Recalculate money totals in code. Reject malformed output and retry at most once with a repair prompt. Mark estimates visibly; the model must not fabricate a source URL or claim live availability.

## 7. API endpoints / tasks

Implement in this order:

1. `plan-trip`: initial generation from Smart Form.
2. `modify-trip`: targeted change to an existing itinerary; send only relevant context and revalidate affected stops.
3. `revalidate-trip`: refresh opening hours, ticket prices and travel assumptions near the visit date.
4. Analytics / usage events: generation started/succeeded/failed, latency, provider, model, estimated token cost, validation errors, itinerary accepted, ticket link clicked and purchase confirmed (where partner reporting allows).

> **Audio is apart from this:** these events are statistics and never decide about a charge. Audio fragments are not kept in the guide tables, which hold one text for a place. See [AUDIO_AND_CREDITS.md](AUDIO_AND_CREDITS.md).

All endpoints must require a verified caller: a valid Supabase user session or, for guest planning, a guest capability as described in [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md). Until that capability exists they accept a session only. Saving always needs a session. Add per-user and per-trip quotas, request-size caps, abuse protection, idempotency and structured error responses. Never expose raw provider errors or secrets.

## 8. Data model migration

Before creating migrations, inspect the current Supabase schema and RLS policies. Reuse existing `trips`, route / stop, family and guide structures where appropriate. Add only missing concepts, likely:
- generation run metadata (provider/model, status, duration, token usage/cost, error code)
- source/offer snapshots (source, URL, checked_at, currency, amount, availability status)
- itinerary version / revision linkage if current schema cannot represent revisions

Do not store unnecessary personal data. Ensure RLS isolates each user's trips and shared-trip access follows the existing sharing model. Review SECURITY DEFINER functions and anonymous grants before launch.

## 9. Frontend migration without UX regression

Do not split the whole 873 KB file in one pass. First create a baseline: screenshots and smoke tests for home, route detail, map, walking mode, menu, family/crew and ticket screens on mobile and desktop.

*Steps 1–3 and 5 are done, with the names in [FRONTEND.md](FRONTEND.md).* Then extract in small, reversible steps:
1. Move inline CSS to `assets/css/tokens.css`, `base.css`, `layout.css`, and feature styles. Preserve order and selectors initially.
2. Move pure helpers to `assets/js/core/`.
3. Move API/auth/Supabase calls to `assets/js/services/`.
4. Move Smart Form and AI planner UI to `assets/js/features/planner/`.
5. Extract existing screens one at a time to `assets/js/features/<feature>/`.
6. Keep a small `app.js` bootstrap and preserve DOM IDs / CSS classes until tests prove they can change.
7. Add ES modules only after checking current hosting paths, script order, service worker caching and browser support.
8. Keep the old entry as a stable shell during migration; use feature flags if both flows need to coexist.

No React/Vue rewrite is recommended for this validation stage. A framework migration would add cost and risk without proving demand.

## 10. Test and acceptance criteria

- Existing screens render and behave identically on supported phone sizes.
- PWA install, manifest, icons and service worker still work.
- Existing route/map/crew/family/ticket flows still work.
- Smart Form validates required fields and provides clear errors.
- LLM keys are absent from browser network payloads and repository.
- Requests without a session or a valid guest capability are rejected; user A cannot read or modify user B's trips.
- Invalid model JSON is rejected safely.
- Totals are recalculated by backend code.
- Price/opening-hour fields include source and checked timestamp or are clearly marked estimated/unverified.
- Generation cost and latency are recorded.
- Quotas stop runaway spend.
- Tests cover no results, provider timeout, rate limit, stale price, over-budget plan and partial provider failure.

## 11. Suggested implementation milestones

**M0 - baseline and inventory**
- Map current UI screens, JS functions, data tables, migrations and Edge Functions.
- Establish screenshot and smoke-test baseline.
- Identify any existing client-side AI / copy-paste workflow and its entry points.

**M1 - backend vertical slice**
- Add provider adapter + `plan-trip` Edge Function.
- Implement one destination and one family itinerary schema.
- Use mock/static factual data first; then connect existing Places and routing integrations.
- Keep frontend UI unchanged except the planner submit call.

**M2 - Smart Form integration**
- Replace client-side AI flow with authenticated backend call.
- Render validated itinerary using existing route/day/stop components.
- Add loading, retry, partial-data and error states.

**M3 - tickets, restaurants, transport**
- Add data adapters and source freshness.
- Add deterministic budget engine and offer links.
- Keep affiliate links disclosed and ranking independent of commission.

**M4 - modularisation**
- Extract frontend CSS/JS incrementally with regression checks.
- No UX redesign in the same PR as extraction.

**M5 - launch hardening**
- RLS/security audit, rate limits, privacy notice, analytics, cost dashboard and monitoring.

## 12. Handoff instructions for Claude

*Written for the start of the work. For the present state and the next steps see [STATUS.md](STATUS.md).*

Start by reading this file and `docs/RESEARCH_AND_DEPLOYMENT.md`. Then inspect the current default branch and live Supabase schema; this branch contains the hand-off docs only, not a completed backend implementation.

Before editing:
1. Inventory all scripts, inline event handlers, global functions, DOM IDs and service-worker dependencies in `index.html`.
2. Identify the current client-side AI entry points (if any); do not assume their names.
3. Inspect migrations and RLS. Do not create duplicate tables.
4. Create a short implementation checklist and tests.
5. Implement M0 and M1 as a focused PR. Do not combine a large frontend split with backend AI implementation.
6. Keep commits small and explain any schema changes.

**Definition of done for first implementation:** a signed-in tester submits Smart Form, the browser calls Supabase Edge Function, the function calls the configured LLM using a server-side secret, validates structured itinerary output and gives it back, the tester saves it with the functions the app already has, and the existing Any Walks UI displays it without exposing provider credentials.
