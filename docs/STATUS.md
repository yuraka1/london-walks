# Where the project stands

The one place that says what is done, what is live and what is only planned. The other documents say *what we want* and *how to do it*; when one of them says something else about the state of things, this page is right.

**Checked on 30 December 2026** against the code of this branch and, reading only, against the live Supabase project and the live page.

## Which document is for what

| Kind | Document | Holds |
|---|---|---|
| Product decision | [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md) | What works without an account, and when to ask for one. Newer than the plan for the AI: where they differ about signing in, this one counts |
| Product and technical plan | [AI_BACKEND_MIGRATION.md](AI_BACKEND_MIGRATION.md) | The planner on the server, activities and tickets (3A), the split of the page |
| Questions | [QUESTIONS.md](QUESTIONS.md) | What waits for a product decision, with the facts, and the answers |
| Working rules | [CLAUDE_IMPLEMENTATION_PROMPT.md](CLAUDE_IMPLEMENTATION_PROMPT.md) | Priorities and what is never done without the word of the owner |
| Plan and design | [PLAN_Q1_Q2.md](PLAN_Q1_Q2.md), [DESIGN_INVITES.md](DESIGN_INVITES.md) | Sharing a walk, inviting to a trip, the page for creators |
| What can go live | [RELEASE_READINESS.md](RELEASE_READINESS.md) | The next public release, the other packages, what blocks each |
| Instructions | [CREATOR_LAUNCH.md](CREATOR_LAUNCH.md), [IPHONE_CHECK_127.md](IPHONE_CHECK_127.md) | Page for creators: what the owner supplies, form, draft of the notice, checklist. Version 127 by hand on an iPhone |
| Going live | [CREATOR_DEPLOYMENT.md](CREATOR_DEPLOYMENT.md) | Pages for creators: settings, blockers, steps, way back. Prepared, not done |
| Drafts, not approved | [CREATOR_LIA_DRAFT.md](CREATOR_LIA_DRAFT.md), [CREATOR_DELETION_DRAFT.md](CREATOR_DELETION_DRAFT.md) | Enquiries of creators: legitimate interests, and how they are deleted. Nothing of it runs |
| Requirements and proposal | [AUDIO_AND_CREDITS.md](AUDIO_AND_CREDITS.md) | Audio for each person of a family, credits, creators: what is confirmed, what is proposed. Where an older document differs about audio, credits or royalties, its section 1 counts |
| Built, for review | [AUDIO_STEPS_0_1.md](AUDIO_STEPS_0_1.md) | Free audio: the sound test for an iPhone, the schema, the list and the player |
| Built, for review | [REVIEW_STEP2.md](REVIEW_STEP2.md) | Invitations, step 2: SQL, functions, rights, tests, way back, risks |
| Technical design, as built | [PLAN_TRIP.md](PLAN_TRIP.md), [FRONTEND.md](FRONTEND.md) | The planner; the files of the page |
| Security, history | [SECURITY_REVIEW_2026-12-30.md](SECURITY_REVIEW_2026-12-30.md) | The first look, kept as it was |
| Security, results | [SECURITY_FINDINGS.md](SECURITY_FINDINGS.md) | What became of each finding, who may do what, what is left open |
| Instructions | [RUNBOOK.md](RUNBOOK.md), [MEET_PUSH_SCHEDULER.md](MEET_PUSH_SCHEDULER.md), [../supabase/DEPLOYMENT_CHECKLIST.md](../supabase/DEPLOYMENT_CHECKLIST.md), [../tests/README.md](../tests/README.md) | Putting changes live, the clock, a new project and the check by hand, the tests |
| Trial version | [TRIAL.md](TRIAL.md) | how it is made, opened, tested and taken away |
| Research | [RESEARCH_AND_DEPLOYMENT.md](RESEARCH_AND_DEPLOYMENT.md) | AI providers and hosting on one day; check again before deciding |

## What is live

| Part | Live | In this branch |
|---|---|---|
| Page | version 127, from `main`, since 30 December | version 128: the same and the player for free audio |
| Sound test `audio-test/` | not there | here, for one test on an iPhone |
| Page for creators | not there, `/creators/` gives 404 | here, hidden from search engines; waits for the form, the Privacy Notice and the [final address](QUESTIONS.md#questions-d-to-f). **Merging this branch would put it, the sound test and version 128 on the site**: [RELEASE_READINESS.md](RELEASE_READINESS.md) |
| `meet-push` | version 4, with the secret of the clock | the same |
| `nearby-places` | version 5, the old one without `guard.ts` | hardened, waiting |
| `plan-trip`, planning without an account | not there | works in the test project: [TRIAL.md](TRIAL.md) |
| Migrations | up to `push_scheduler_secret` | eight more: `guest_planner` (approved for nothing but the trial), `links_expire`, `least_access`, `search_limit_per_person`, `ai_runs`, `trip_place_and_captain`, `trip_invites`, `audio_fragments` |

A test or a migration in this branch protects nobody until it is live. The column "Live" below says so for each line.

## Requirements

**Tested** means a test in `tests/` shows it. **Partly** says what is missing. **Planned**: nothing is built.

### Security

| Requirement | In the branch | Live |
|---|---|---|
| Only the clock starts due reminders; strict requests; secrets apart from sessions | Tested: `push-auth.mjs`, `push.mjs` | Yes. Seen there: 401 without and with a wrong secret, 200 from the clock. **A reminder on a real phone has not been seen yet** |
| `verify_jwt` off, with a check of our own in each function | Tested | Yes, on purpose: [MEET_PUSH_SCHEDULER.md](MEET_PUSH_SCHEDULER.md) |
| Links: 128 random bits, unique, can be turned off | Tested: `access.mjs` | Yes |
| Links end; less is told without an account | Tested | **No** |
| Wrong tokens are counted and slowed down | Planned: [question 1](QUESTIONS.md) | No |
| Family invitation does not reach the server in the address | Tested: `t3` | Yes, with version 127 |
| A stranger, a member, a friend in the trip see and change only their own | Tested: `access.mjs`, every table and every callable function | Compared on 30 December: every policy and every function there is the same as in the files before the four new migrations. No test runs against the live project itself |
| Functions with the rights of the owner: fixed search path, check of the caller | Tested | Yes: 82 functions, none without a path |
| An invitation never takes a family from its owner | Tested | **No**. Only somebody who may already invite to this family can do it |
| Unused rights and tables closed | Tested | **No**: 15 tables still have TRUNCATE, 5 unused ones can be read by the family, 18 old GPS points among them |
| Google search: size, kinds, time limits, plain errors, list of pages, 40 a day for one person | Tested: `nearby.mjs` | **No**. Live: signed-in only, 100 a day and 950 a month for all together, errors of Google are passed on |
| Type check of the functions | `nearby-places` and `plan-trip` pass `deno check`. `meet-push` has three complaints in `webpush.ts` about the kind of a byte buffer: only names of types, it runs and is tested. Nothing in GitHub checks types yet | The same code runs |
| No keys in Git or in the page | Scan of the whole history on 30 December; not a test that runs by itself | – |
| Leaked-password protection, redirect addresses, key of Google | – | Owner checks: [RUNBOOK.md](RUNBOOK.md). Both accounts there use Google, none a password |
| Files of the migrations and the live database agree | Partly: five numbers, one missing file and eight rules differ, [checklist](../supabase/DEPLOYMENT_CHECKLIST.md#numbers-of-the-migrations) | – |
| `pg_net` out of `public` | Steps written | No, no risk by itself |

### The planner on the server

| Requirement | State |
|---|---|
| Form with a version, checked on the server, 8 KB at most | Tested. Missing: a finish point |
| Provider behind an interface, chosen by settings; key only on the server | Tested with a stand-in for the server of the provider. **Never tried with a real model** |
| Model gives JSON, one chance to correct; prices, hours, links in its notes refused | Tested |
| Sums, times, ways and budget counted in code | Tested. Ways are a straight line and a bit more, always marked "estimated" |
| Limits, the same question not paid twice, tokens and cost written down | Tested: `plan-trip.mjs`. Limits are written in the migration, not in a setting |
| Real places, hours, prices, routes | Planned. Now 14 places of one city by hand, without hours and prices |
| Form and plan in the app | Planned. The app has a form (`New walk`), but it makes a question for ChatGPT that a person copies |
| Prices never come from a model | Kept in `plan-trip`. **Contradicted by the app of today:** ticket advice, guides and new walks come from answers of ChatGPT that a person pastes; the app shows their source and date and counts the sums. The owner decided to keep this until the server takes over |
| `modify-trip`, `revalidate-trip`, usage events | Planned |

### Guest first

| Requirement | State |
|---|---|
| Open a shared walk without an account, read-only | Tested: `t26`, `access.mjs` |
| The way from a shared walk into the app | Partly: the button leads to the sign-in screen |
| Keep a copy: sign in, and the copy is there afterwards | Tested: `t26`. The one piece of "plan first, sign in later" that exists. The copy waits on the phone, no server knows it before |
| Fill in the form, plan, change, count without an account | **Contradicted:** the whole app stands behind the sign-in screen, `nearby-places` and `plan-trip` refuse without a session |
| Save asks to sign in and keeps the plan and the answers of the form | Planned. The answers already lie on the phone (`lw-new-walk`) |
| Save into an account | Partly: a walk is saved into a **family**. Somebody without one can only keep it on the phone |
| Guest pass, limits for guests, taking over exactly once | Planned: proposal in [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md#proposal-for-the-technical-design) |

Of the twelve acceptance tests there, in this branch: 4 is met; 5, 7 and 12 are met for what exists today (links, sessions, keys); 10 is met by all tests together; 1, 2, 3, 6, 8, 9 and 11 wait for the guest part. For 8 only the shared copy exists.

### Activities and Viator

| Requirement | State |
|---|---|
| Neutral interface, own model of an activity and an offer | Planned, on purpose: only when a provider has given access |
| Planner and page do not know the format of a provider | True today: `Place` in `plan-trip/places.ts` is our own. An offer (price, availability, terms, link) has no place in it yet |
| Partner links, mark and explanation, order not by commission | Planned. **There is no partner link anywhere in the code** |
| Access to the API, terms, commission | Not asked for yet. Nothing may be built on them |
| No platform for many providers | Kept |

### Family audio, credits, creators

| Requirement | State |
|---|---|
| Audio fragments, several for a place, by several creators | Tested for **free** audio: `audio.mjs`, `t87`. Not tried with a real storage or on an iPhone; no content exists. [Details](AUDIO_STEPS_0_1.md) |
| One balance of credits for a family, charged once for a person and fragment | Planned. No wallet, no payment, no ledger |
| Royalties that can be traced | Planned. No rate and no rule is approved |
| What there is to build on | Places with a common number, families and roles, closed tables, functions that answer the same question once, tests on a real PostgreSQL |

### The page

| Requirement | State |
|---|---|
| Split in small steps, same look, no framework | Tested: `shots.js` (9 screens, 3 sizes, no difference), all tests. `cloud.js` is still one large piece: [FRONTEND.md](FRONTEND.md) |
| Starts also when a file is missing or something on the phone is damaged, and says so | Tested: `t85`. Live since version 127 |
| Works without a connection, versions never mix | Tested in Chrome: `t9`, `t22`. **Not seen on a real iPhone** |
| Screens, families, trips, tickets, map, messages still work | about 2970 checks in 100 runs, on GitHub after every push |

## Decisions the owner has to make

1. **Sharing a walk and inviting to a trip:** the database part (step 2) is built in this branch, corrected after the first review and [waits for the design of handing over a family and a fresh review](REVIEW_STEP2.md#after-this-review). The screens (step 3) are not started. Nothing may be applied.
2. **How a guest is known to the server**, and how much of the limits guests may use. See the proposal.
3. **An account without a family.** Suggested: the first save makes a family of one by itself.
4. **Provider and budget of the AI, source of places:** [PLAN_TRIP.md](PLAN_TRIP.md).
5. **Viator:** ask for access or not. No code before that.
6. ~~Audio and credits~~: [answered](QUESTIONS.md#answers-q3) on 30 December. Steps 0 and 1 (free audio) are built in the branch and wait for a review; a story goes on when its place is closed, with the player behind the button of the walk: [Q5](QUESTIONS.md#q5-audio-and-the-button-of-the-walk); credits, prices and rates of royalties are not started.
7. **The next release and the new words for creators:** [RELEASE_READINESS.md](RELEASE_READINESS.md#5-needs-the-product-owner), asked in [Q4](QUESTIONS.md#q4-next-release).

## What only the owner can do

- Say yes to each step of [RUNBOOK.md](RUNBOOK.md).
- A Privacy Notice for the app and the creator form, and the form itself: [conditions](PLAN_Q1_Q2.md#7-page-for-creators-exact-changes).
- Try a reminder on a real phone.
- The four checks in "Only the owner of the project can check" of the runbook.
- Accounts and keys: AI provider, Viator, a domain.

## Next steps, in this order

1. ~~Publish version 127~~: done on 30 December. Look at it on an iPhone. The page for creators comes some days later: [why](PLAN_Q1_Q2.md#7-page-for-creators-exact-changes).
2. The runbook: function `nearby-places`, then three migrations. This is release R1 of [RELEASE_READINESS.md](RELEASE_READINESS.md). **Before any guest gets in:** guests make the open rights and the missing limit per person matter.
3. Guest part 1, without the server: the app opens without an account, the plan and the form stay on the phone, Save asks to sign in and puts them into the account.
4. Decide on the AI provider and places; put `ai_runs` and `plan-trip` live with the stand-in, then with a real model for signed-in people.
5. Guest part 2: a short-lived pass and limits of their own for search and planner.
6. Activities, once a provider has given access.
