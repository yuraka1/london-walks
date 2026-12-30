# Any Walks: research findings and launch / hosting recommendation

**Date:** 2026-12-30  
**Purpose:** factual notes for the Smart Form + backend AI implementation and Claude hand-off.

*Prices, limits and terms of other companies are those of that day and were not checked again. Statements about our own code describe the start of the work; today's state is in [STATUS.md](STATUS.md).*

## 1. Product / technical findings

- Any Walks currently has a large single-file frontend entry, `index.html`; a previous repository inspection measured it at approximately 873 KB. The first lines show extensive inline CSS and the PWA/mobile-first shell.
- The repository has a `manifest.webmanifest`, icon assets and local Leaflet CSS. Preserve PWA behaviour and asset paths during any split.
- No root `package.json` was found during this inspection. This suggests a static-site workflow, but inspect the full tree and deployment configuration before concluding there is no build pipeline elsewhere.
- Supabase Edge Function `nearby-places` exists and authenticates requests by validating the bearer token against Supabase Auth. It reads `GOOGLE_MAPS_API_KEY` from Supabase secrets.
- That function currently has a hard-coded CORS origin of `https://yuraka1.github.io`. If a custom domain or another hosting origin is introduced, update CORS to an explicit allowlist of production + preview origins. Do not use wildcard CORS with authenticated requests.
- Existing route, family, guide, crew, ticket and map concepts should be reused after inspecting live schema. Avoid speculative schema duplication.

## 2. AI provider research

The free options below are useful for development and low-volume validation, but must not be treated as dependable production capacity.

### OpenRouter
- Official FAQ states free model variants are limited to 20 requests/minute and 50 requests/day for accounts below the qualifying credit threshold; after at least $10 lifetime credits, the daily free-model ceiling rises to 1,000. Provider/model-specific limits can still apply.
- It offers an OpenAI-compatible API, which makes it convenient for a provider adapter and model comparisons.
- Free models may change, be unavailable or be unsuitable for production. Keep model IDs configurable.
- Sources:
  - https://openrouter.ai/docs/faq
  - https://openrouter.ai/docs/api_reference/limits
  - https://openrouter.ai/pricing

### Groq
- Candidate for fast inference and prototype testing. Current per-model rate limits and available free/developer allowance must be checked in the Groq console/docs immediately before implementation; do not hard-code a blanket quota into the business plan.
- Official limits page: https://console.groq.com/docs/rate-limits

### Cloudflare Workers AI
- Candidate if the team later wants inference close to Cloudflare edge infrastructure. Confirm current daily Neurons allowance, model catalogue, commercial terms and data handling in the official pricing/docs before selecting it.
- Official pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/

### Google Gemini API
- Has free-tier access for selected models, but eligibility, region, data-use terms and commercial-use conditions need explicit review before use with a UK-facing commercial product.
- Do not choose it solely because a free tier exists. Verify the current official terms and Google AI Studio pricing for the exact model and account region.
- Official pricing: https://ai.google.dev/gemini-api/docs/pricing

### Recommendation
- Implement a provider-neutral adapter, not a hard dependency on any one vendor.
- For the first prototype, benchmark Groq and OpenRouter with the same 20-30 family-trip test prompts.
- Score structured-output validity, itinerary feasibility, factual-grounding behaviour, latency and cost. Keep factual prices/opening hours out of the LLM's authority.
- A free-tier provider can be a development default; add a configurable paid fallback before public launch if reliability matters.
- Never send API keys to the browser. Store them in Supabase Edge Function secrets.

## 3. Hosting research and recommendation

### Recommended initial setup: Cloudflare Pages for the static frontend + Supabase for backend
This matches the current static/PWA-style frontend and avoids a frontend framework migration.

Reasons:
- Cloudflare Pages serves static assets from its global network. Official Pages pricing docs state static asset requests are free and unlimited; Pages Functions usage is governed by Workers quotas.
- The app already uses Supabase for auth/data/functions, so do not move backend responsibilities just to host HTML.
- Connect the GitHub repository to Pages for automatic deploys. Use a preview deployment for each branch/PR and a production deployment from the chosen production branch.
- Add a custom domain when ready; configure the same origin in Supabase Auth redirect allowlists and the Edge Function CORS allowlist.
- Keep secrets in Supabase, not in Pages environment variables unless a Pages Function genuinely needs them.

Official docs:
- https://developers.cloudflare.com/pages/functions/pricing/
- https://developers.cloudflare.com/pages/platform/limits/

### Alternative: Netlify
- Netlify advertises a Free plan and explicitly says commercial projects are allowed within the plan's credit limits.
- It is a viable alternative if its GitHub deploy previews and workflow suit the team.
- Check current credits and bandwidth/build limits before launch.
- Official pricing: https://www.netlify.com/pricing/
- Commercial-use FAQ: https://www.netlify.com/pricing/

### Avoid relying on Vercel Hobby for a commercial product
- Vercel's terms describe the Hobby plan as for personal, non-commercial use.
- If the product is operated commercially, choose an eligible paid plan or another host.
- Official terms: https://vercel.com/legal/terms

### GitHub Pages
- It is suitable for the current static prototype and may remain usable during validation.
- It is less convenient as the long-term product hosting workflow when custom-domain routing, previews, redirects and production configuration become important. Supabase remains the backend regardless.
- Existing function CORS currently permits the GitHub Pages origin; update carefully when switching hosts.

## 4. Should index.html be split?

*Done as far as [FRONTEND.md](FRONTEND.md) says; the names there differ from the structure suggested here.*

**Yes, but incrementally.** A roughly 873 KB monolithic HTML file is hard to maintain, review and test. However, a one-shot split risks breaking a carefully tuned UX because styles, DOM IDs, inline handlers, global functions, script order, service-worker caching and PWA paths may be coupled.

Recommended approach:
1. Establish visual / interaction baselines first.
2. Extract CSS without changing selectors or order.
3. Extract pure JavaScript helpers.
4. Extract API and Supabase services.
5. Extract feature modules screen by screen.
6. Keep the existing DOM and CSS hooks stable.
7. Add ES modules only after validating the current browser / hosting / service-worker setup.
8. Do not introduce React/Vue or redesign the UI as part of this refactor.

Suggested eventual structure:

```
/
  index.html
  manifest.webmanifest
  service-worker.js (existing name may differ; preserve it)
  assets/
    css/
      tokens.css
      base.css
      layout.css
      components.css
      features/
    js/
      app.js
      core/
      services/
        supabase.js
        ai-client.js
        places.js
        routing.js
        tickets.js
      features/
        planner/
        routes/
        map/
        family/
        tickets/
  supabase/
    functions/
      plan-trip/
      modify-trip/
      revalidate-trip/
      nearby-places/
  docs/
    AI_BACKEND_MIGRATION.md
    RESEARCH_AND_DEPLOYMENT.md
```

Do not create all folders upfront if there is no code to put in them. Move code in small, testable units.

## 5. Research / launch decisions

1. Smart Form is the primary entry point; conversational editing can be a later enhancement.
2. Backend AI is mandatory for the product direction, but LLM output must be constrained and validated.
3. Prices, hours, availability, arithmetic and route feasibility must be grounded in providers and deterministic backend logic.
4. Start with one destination (Prague) and one complete family scenario.
5. Keep affiliate ranking independent of commission and disclose affiliate links.
6. Instrument per-generation provider/model, latency, token usage, cost, validation errors and user acceptance.
7. Budget for API spend even if development begins on free tiers. Free quotas are not an SLA.
8. For launch, prefer Cloudflare Pages + existing Supabase backend; Netlify is a valid alternative. Do not use Vercel Hobby for a commercial product under its current non-commercial restriction.

## 6. Open questions Claude must resolve from the actual repository / Supabase project

- What is the actual current default branch and deployment workflow?
- Which service worker file and cache version are currently active?
- Which Supabase tables / RLS policies already represent trips, route stops, tickets and shared access?
- Which client-side AI or ChatGPT-copy workflow exists in the current code, and which screens depend on it?
- What are the actual current Google Places / routing quotas and cost caps?
- What exact AI provider terms apply to the account, chosen model and UK commercial use?
- Which custom domain is available and who controls its DNS?

Answers found since:

- `main` is the default branch. GitHub Pages publishes it as it is, without a build.
- The service worker is `sw.js`; its version stands in `CACHE`. The live number is in [STATUS.md](STATUS.md).
- Trips, stops, tickets and shared access: the table in [SECURITY_FINDINGS.md](SECURITY_FINDINGS.md#who-may-do-what).
- ChatGPT by copy and paste is used for a new walk, changes to a walk, guides, opening hours, tickets and trains. The questions are written in functions named `…Prompt`; most of the answers are read in `assets/js/core/answers.js`.
- Google search: 100 requests a day and 950 a month for all together, 40 a day for one person once the migration is live. Walking routes come from an open server without a key.

Still open: the terms of the AI provider for this account, and the domain.
