# Where the project stands

The one place that says what is done, what is live and what is only planned. The other documents say *what we want* and *how to do it*; when one of them says something else about the state of things, this page is right.

**Updated on 2 January 2027** for `develop`; the live side was checked on 30 December against the code of this branch and, reading only, against the live Supabase project and the live page.

## Which document is for what

| Kind | Document | Holds |
|---|---|---|
| Gaps, architecture, order of work | [ROADMAP.md](ROADMAP.md) | The newest picture of what is done and what comes next |
| Technical design, as built | [AI_TASKS.md](AI_TASKS.md), [GUIDE_CONTENT.md](GUIDE_CONTENT.md), [GUIDE_DISCOVERY.md](GUIDE_DISCOVERY.md), [CLOSED_CONTENT.md](CLOSED_CONTENT.md), [CHILD_LINKS.md](CHILD_LINKS.md) | All AI questions and the switch `legacy_manual_ai`; places, stories and tours of guides; finding guides; what is not for everybody, S1 to S7; a child's own phone without an account |
| The public website | [WEBSITE.md](WEBSITE.md), [report](WEBSITE_REPORT.md) | Pages, addresses, the way into the app, what is needed before it is published. Not published |
| Demo and design | [CREATOR_EARNINGS.md](CREATOR_EARNINGS.md) | Earnings of guides: a demo in the trial, the design of payouts, what is needed before real money |
| Decision, and how it is done | [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md), [CONSOLIDATION_PLAN.md](CONSOLIDATION_PLAN.md), [FEATURE_FLAGS.md](FEATURE_FLAGS.md) | One code, one branch, a test project of its own; the audit of the branches; the five switches |
| Requirements | [GUIDE_REQUIREMENTS.md](GUIDE_REQUIREMENTS.md) | The words of the owner on guides and earnings |
| Rule | [AI_TESTING.md](AI_TESTING.md) | No live AI in development and tests, and how that is made sure |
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
| Built, for review | [REVIEW_STEP2.md](REVIEW_STEP2.md), [INVITE_SCREENS.md](INVITE_SCREENS.md) | Invitations, step 2: SQL, functions, rights, tests, way back, risks; step 3: the screens |
| Design, for review | [DESIGN_ACCOUNT_HANDOVER.md](DESIGN_ACCOUNT_HANDOVER.md) | R: a family is handed over before an account goes. Nothing of it is built |
| For the fresh review | [INVITES_EVIDENCE.md](INVITES_EVIDENCE.md) | Invitations: hashes, rights, tokens, races, zones, accounts, the order of the live database, way back, the gate |
| The whole way | [JOURNEYS.md](JOURNEYS.md), [brief](CLAUDE_END_TO_END_COMPLETION.md) | The twelve journeys through the app, what shows each, what stands in for the services, what is open |
| Technical design, as built | [PLAN_TRIP.md](PLAN_TRIP.md), [FRONTEND.md](FRONTEND.md) | The planner; the files of the page |
| Security, history | [SECURITY_REVIEW_2026-12-30.md](SECURITY_REVIEW_2026-12-30.md) | The first look, kept as it was |
| Security, results | [SECURITY_FINDINGS.md](SECURITY_FINDINGS.md) | What became of each finding, who may do what, what is left open |
| Instructions | [RUNBOOK.md](RUNBOOK.md), [MEET_PUSH_SCHEDULER.md](MEET_PUSH_SCHEDULER.md), [../supabase/DEPLOYMENT_CHECKLIST.md](../supabase/DEPLOYMENT_CHECKLIST.md), [../tests/README.md](../tests/README.md) | Putting changes live, the clock, a new project and the check by hand, the tests |
| Technical design, as built | [HOME.md](HOME.md) | The first screen, the one destination, arriving, the map of how the pages are connected |
| Trial version | [TRIAL.md](TRIAL.md) | how it is made, opened, tested and taken away |
| Research | [RESEARCH_AND_DEPLOYMENT.md](RESEARCH_AND_DEPLOYMENT.md) | AI providers and hosting on one day; check again before deciding |

## What is live

| Part | Live | In this branch |
|---|---|---|
| Page | version 134, from `main`, since 2 January 2027, and the same in the test app: [134](RELEASE_134.md), [133](RELEASE_133.md), [132](RELEASE_132.md), [131](RELEASE_131.md), [130](RELEASE_130.md), [129](RELEASE_129.md), [128](RELEASE_128.md) | version 135: “‹ Back” in place of “‹ Home”, and the texts of the new first page of the website for the counter |
| Ways in | [every address](ADDRESSES.md) | the same page |
| Sound test `audio-test/` | not there | here, for one test on an iPhone |
| Page for creators | not there, `/creators/` gives 404 | here, hidden from search engines; waits for the form, the Privacy Notice and the [final address](QUESTIONS.md#questions-d-to-f). `_config.yml` keeps it, the sound test and the drafts out of the live site |
| `meet-push` | version 4, with the secret of the clock | the same |
| `nearby-places` | hardened, with the switch `places_search` | the same |
| `ai-task` | there, in practice mode: no key of an AI service. Only testers reach it | the same. `plan-trip` is only in the test project |
| "Walk it again", "Replace" at a stop, "End the walk" | there since [version 132](RELEASE_132.md); not yet tried on [an iPhone](IPHONE_CHECK_132.md) | the same |
| Screens of the private invitations | not there | in `later/`, not in the page |
| Migrations | all but the two of the invitations | `trip_place_and_captain` and `trip_invites` wait for their review: [REVIEW_STEP2.md](REVIEW_STEP2.md) |

A test or a migration in this branch protects nobody until it is live. The column "Live" below says so for each line.

## Requirements

**Tested** means a test in `tests/` shows it. **Partly** says what is missing. **Planned**: nothing is built.

### Security

| Requirement | In the branch | Live |
|---|---|---|
| Only the clock starts due reminders; strict requests; secrets apart from sessions | Tested: `push-auth.mjs`, `push.mjs` | Yes. Seen there: 401 without and with a wrong secret, 200 from the clock. **A reminder on a real phone has not been seen yet** |
| `verify_jwt` off, with a check of our own in each function | Tested | Yes, on purpose: [MEET_PUSH_SCHEDULER.md](MEET_PUSH_SCHEDULER.md) |
| Links: 128 random bits, unique, can be turned off | Tested: `access.mjs` | Yes |
| Links end; less is told without an account | Tested | Yes, since 1 January 2027 |
| Wrong tokens are counted and slowed down | Planned: [question 1](QUESTIONS.md) | No |
| Family invitation does not reach the server in the address | Tested: `t3` | Yes, with version 127 |
| A stranger, a member, a friend in the trip see and change only their own | Tested: `access.mjs`, every table and every callable function | Compared on 30 December: every policy and every function there is the same as in the files before the four new migrations. No test runs against the live project itself |
| Functions with the rights of the owner: fixed search path, check of the caller | Tested | Yes: 82 functions, none without a path |
| An invitation never takes a family from its owner | Tested | Yes, since 1 January 2027 |
| Unused rights and tables closed | Tested | Yes, since 1 January 2027; the old GPS points are deleted |
| Google search: size, kinds, time limits, plain errors, list of pages, 40 a day for one person | Tested: `nearby.mjs` | Yes, since 1 January 2027. A search from a phone has not been seen yet |
| Type check of the functions | `nearby-places` and `plan-trip` pass `deno check`. `meet-push` has three complaints in `webpush.ts` about the kind of a byte buffer: only names of types, it runs and is tested. Nothing in GitHub checks types yet | The same code runs |
| No keys in Git or in the page | Scan of the whole history on 30 December; not a test that runs by itself | – |
| Leaked-password protection, redirect addresses, key of Google | – | Owner checks: [RUNBOOK.md](RUNBOOK.md). Both accounts there use Google, none a password |
| Files of the migrations and the live database agree | Partly: five numbers, one missing file and eight rules differ, [checklist](../supabase/DEPLOYMENT_CHECKLIST.md#numbers-of-the-migrations) | – |
| `pg_net` out of `public` | Steps written | No, no risk by itself |

### The planner on the server

*The first slice, `plan-trip`. What the app uses now is in [AI_TASKS.md](AI_TASKS.md) and [ROADMAP.md](ROADMAP.md#1-gap-analysis); where a line below says something else, those count.*

| Requirement | State |
|---|---|
| Form with a version, checked on the server, 8 KB at most | Tested. Missing: a finish point |
| Provider behind an interface, chosen by settings; key only on the server | Tested with a stand-in for the server of the provider. **Never tried with a real model** |
| Model gives JSON, one chance to correct; prices, hours, links in its notes refused | Tested |
| Sums, times, ways and budget counted in code | Tested. Ways are a straight line and a bit more, always marked "estimated" |
| Limits, the same question not paid twice, tokens and cost written down | Tested: `plan-trip.mjs`. Limits are written in the migration, not in a setting |
| Real places, hours, prices, routes | Planned. Now 14 places of one city by hand, without hours and prices |
| Form and plan in the app | Tested: `planner-page.mjs`, `ask-page.mjs` |
| Prices never come from a model | Kept in `plan-trip`. In `ai-task` prices are read from pages found on the web, each with its address and date; without a page there is no price. Sums are counted in code |
| Changes in words, hours and prices looked up again | Tested: tasks `change`, `hours`, `prices` |
| Usage events | Planned |

### Guest first

| Requirement | State |
|---|---|
| Open a shared walk without an account, read-only | Tested: `t26`, `access.mjs` |
| The way from a shared walk into the app | Partly: the button leads to the sign-in screen |
| Keep a copy: sign in, and the copy is there afterwards | Tested: `t26`. The one piece of "plan first, sign in later" that exists. The copy waits on the phone, no server knows it before |
| Fill in the form, plan, change, count without an account | Tested: `planner-page.mjs`, `ask-page.mjs`. Live: still behind the sign-in screen |
| Save asks to sign in and keeps the plan and the answers of the form | Tested, also who goes and the tour |
| Save into an account | Tested: `save_walk_once` makes a family of one when there is none |
| Guest pass, limits for guests, taking over exactly once | Tested: `trial.mjs`. How much guests get is open |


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
| Profiles, recommendations, series and lists of guides | Tested: `guides.mjs`, `guides-page.mjs`. Not live |
| Royalties that can be traced | Only a demo with invented events, tested: `earnings.mjs`, `race.mjs`, `earnings-page.mjs`. No rate is approved, no real one exists |
| What there is to build on | Places with a common number, families and roles, closed tables, functions that answer the same question once, tests on a real PostgreSQL |

### The page

| Requirement | State |
|---|---|
| Split in small steps, same look, no framework | Tested: `shots.js` (9 screens, 3 sizes, no difference), all tests. `cloud.js` is still one large piece: [FRONTEND.md](FRONTEND.md) |
| Starts also when a file is missing or something on the phone is damaged, and says so | Tested: `t85`. Live since version 127 |
| Works without a connection, versions never mix | Tested in Chrome: `t9`, `t22`. **Not seen on a real iPhone** |
| Screens, families, trips, tickets, map, messages still work | about 3700 checks in 116 runs, on GitHub after every push |

## Decisions the owner has to make

1. **Sharing a walk and inviting to a trip:** the database part (step 2) is built in this branch, corrected after the first review and waits for a [fresh review](INVITES_EVIDENCE.md); the design of handing over a family is [written](DESIGN_ACCOUNT_HANDOVER.md). The screens (step 3) are [built and tested](INVITE_SCREENS.md) against it and work with the older database too. Nothing may be applied.
2. **How much guests may ask for free:** now 8 questions, 3 of them on the web, in [AI_TASKS.md](AI_TASKS.md#limits).
3. ~~An account without a family~~: built as suggested, the first save makes a family of one.
4. **Budget of the AI, and a yes to one live run** in the test project: [AI_TESTING.md](AI_TESTING.md#a-live-test-after-a-yes).
5. **Viator:** ask for access or not. No code before that.
6. ~~Audio and credits~~: [answered](QUESTIONS.md#answers-q3) on 30 December. Steps 0 and 1 (free audio) are built in the branch and wait for a review; a story goes on when its place is closed, with the player behind the button of the walk: [Q5](QUESTIONS.md#q5-audio-and-the-button-of-the-walk); credits, prices and rates of royalties are not started.
7. **The next release and the new words for creators:** [RELEASE_READINESS.md](RELEASE_READINESS.md#5-needs-the-product-owner), asked in [Q4](QUESTIONS.md#q4-next-release).

8. **Guides:** who may put content in, who checks it, what is shown of closed tours: [Q6](QUESTIONS.md#q6-places-stories-and-tours-of-guides).
9. **Money and trust of guides:** shares, waiting, ratings: [Q7](QUESTIONS.md#q7-guides-money-and-trust).

10. **One branch:** done, `develop`: [CONSOLIDATION_PLAN.md](CONSOLIDATION_PLAN.md#5-plan). Who gets which switch in the first release: [Q8](QUESTIONS.md#q8-one-branch-and-switches).

## What only the owner can do

- Say yes to each step of [RUNBOOK.md](RUNBOOK.md).
- A Privacy Notice for the app and the creator form, and the form itself: [conditions](PLAN_Q1_Q2.md#7-page-for-creators-exact-changes).
- Try a reminder on a real phone.
- The four checks in "Only the owner of the project can check" of the runbook.
- Accounts and keys: AI provider, Viator, a domain.

## Next steps

They stand in one place: [ROADMAP.md](ROADMAP.md#3-roadmap).
