# What can go live, and what cannot

30 December 2026, by Claude, on the branch `feature/backend-ai-modularisation-plan`. Live state read again on that day, reading only. **An assessment, not an approval: nothing was merged, applied or deployed.**

**Short answer.** The app itself is out already: version 127, and nothing newer of it is waiting. **The next public release is the page for creators, alone.** The code is ready; it waits for a Privacy Notice, a form and an iPhone check, all from the owner. **This branch must not be merged as a whole:** it would put the sound test and version 128 on the site as well.

**Since 31 December** the main app with AI on the server and tours is built and tested in `feature/trial-version` and runs in a test project. It is **not** a release: what it waits for stands in [ROADMAP.md](ROADMAP.md#3-roadmap), steps B to F. The page for creators stays a release of its own: [CREATOR_DEPLOYMENT.md](CREATOR_DEPLOYMENT.md).

## The release candidate: page for creators

| | |
|---|---|
| Files | `creators/index.html`, `creators/share.jpg`, `tests/t86.js` as they are in commit `64cb387`; `privacy/index.html`, not written yet |
| Commits | Not picked one by one, because older commits mix the page with documents and invitations. A small branch from `main` takes the three files as they are: `git checkout 64cb387 -- creators tests/t86.js` |
| Changed at launch, in one go | `data-form` and `data-privacy`, the four address lines, `noindex` away |
| Needs | The font, the icon and version 127 of the app, all on `main`. **No migration, no function, no new version of the app, no server** |
| Not in it | Invitations, audio and credits, the planner, the security changes on the server |

**Tested.** The three files alone on top of today's `main`, in a copy: the page `t86` 58 of 58, start and other addresses `t85` 33, offline and versions `t9` 16 and `t22` 9, check of the project. In the same way the moment of the launch, with invented addresses: 53 of 53, and refused as soon as the Privacy Notice is missing.

**Not tested:** a real form, a real Privacy Notice, any iPhone, other browsers than Chrome.

| Risk | What helps |
|---|---|
| A phone that still has version 123 shows a broken app on its first visit to `/creators/` | Some days since 127; "Refresh the app" |
| Name and contact in the notice are public, answers of strangers have to be deleted in time | A contact made for this; the reminder in the calendar |
| Interest before there is anything to join | The page says so; the message after sending too |
| Way back | Take the folder away again: a normal small change. The app is not touched. Close the form in Google |

**What the owner supplies, the draft of the notice, the form, the test of the whole way, the checklist:** [CREATOR_LAUNCH.md](CREATOR_LAUNCH.md). **iPhone:** [IPHONE_CHECK_127.md](IPHONE_CHECK_127.md).

## In five groups

### 1. Already live

| | |
|---|---|
| Page | Version 127, and its service worker. Seen at the public address |
| Database | Migrations up to `push_scheduler_secret` |
| Functions | `meet-push` version 4; `nearby-places` version 5, the old one |
| Not there | `/creators/` and `/audio-test/` answer 404. No storage bucket, no table for audio, invitations or AI |

**Not verified yet although live:** version 127 on a real iPhone; a reminder on a real phone.

### 2. Implemented but not deployed

| Package | What | Verdict |
|---|---|---|
| R1 | `nearby-places` with `guard.ts`; `links_expire`, `least_access`, `search_limit_per_person` | Ready, group 3 |
| R2 | `audio-test/`, the sound test of step 0 | Ready, group 3 |
| R3 | Audio step 1: version 128 and `audio_fragments` | Blocked, group 4 |
| R4 | Page for creators | **Next.** Code ready, waits for the owner |
| R5 | Invitations: two migrations, `trip_place_and_captain` and `trip_invites` | Blocked, group 4 |
| R6 | Main app with AI on the server and tours: `ai-task`, `ai_runs`, `guest_planner`, `ai_tasks`, `guide_content`, version 128 | Built and tested, blocked, group 4 |

There is **no finished improvement of the page itself waiting**: apart from R3 the app in this branch is the one that is live.

### 3. Ready for release, each after its own yes

**R1. Security on the server**

| Question | Answer |
|---|---|
| Needs a merge? | No. The files are on `main` already |
| Order | Function first, then the three migrations one by one: [RUNBOOK.md](RUNBOOK.md#order) |
| Function with the database of today? | Yes. It knows all answers of the old limit and one more |
| Page 127 with the new database? | Yes. All tests of `main` on its own files: 2355 checks in 86 runs, none failed. That is the page of 127 with these three migrations and also `ai_runs`, a closed table the page never asks for; without `ai_runs` it was not run |
| What people see | Nothing, except: a link to a walk ends a year after it was last shared, one to a trip a year after it was made or a day after the trip. One person can search 40 times a day; when that is used up the app says so. Links that exist get a year from the day of the migration |
| Why now | Until then one signed-in person can use up the searches of everybody, and unused tables with old positions can be read by the family |
| Way back | Written for each part in [RUNBOOK.md](RUNBOOK.md#way-back) |
| Before | A backup. **Look whether there is one:** the free plan of Supabase may keep none, then export first. Never `supabase db push` |
| After | The five checks of the runbook, by hand, on a phone |
| Left over | The tests ran against a copy built from the files, not against the live project. Eight old rules exist only there; none of the three migrations touches them |

**R2. The sound test.** One folder on `main`, taken out of this branch by itself. Nothing of the app or its version changes. Anybody who knows the address could open it; there is nothing in it but a counting voice. It goes away after the test. How and why: [AUDIO_STEPS_0_1.md](AUDIO_STEPS_0_1.md#step-0-the-sound-test).

### 4. Blocked

| Package | By what |
|---|---|
| R3 Audio, step 1 | Result of step 0 on an iPhone · review of the schema · storage rule tried on a test project · at least one real fragment whose creator has accepted terms (there are no creator terms yet) · yes to the migration and to version 128 |
| R4 Page for creators | Privacy Notice, form, iPhone check, yes: [checklist](CREATOR_LAUNCH.md#checklist) |
| R5 Invitations | Step 2 is [not approved](REVIEW_STEP2.md#after-this-review): the design for handing over a family is missing. Step 3, the screens, is not started. **The migrations alone would harm:** they close the old way to invite, and page 127 does not know the new one |
| R6 Main app | One live run in the test project to look at quality and cost · credit at a provider · how much guests get · Privacy Notice of the app · R1 before guests come in · R3, whose tables the stories use · iPhone check · yes to each step of [the runbook](RUNBOOK.md#main-app-with-ai-on-the-server) |

### 5. Needs the product owner

1. For R4, first: [the six things](CREATOR_LAUNCH.md#what-the-owner-has-to-supply).
2. Yes or no to R1. Not a part of the public release.
3. Yes or no to R2, and ten minutes with an iPhone.
4. A Privacy Notice for the app itself, not only for the form.
5. Review of the schema of audio step 1.
6. When Claude writes the design for handing over a family (R). It holds up R5, and the Privacy Notice has to say how an account is deleted.

## Order that follows

1. The owner checks 127 on an iPhone, and makes the form and the notice. If the app is wrong somewhere, that comes first.
2. **R4, the page for creators.** Then "Become a creator" in the app, with the next version of the app; it takes the number 128, and audio a later one.
3. R1, at any time: it does not depend on the page, nor the page on it.
4. R2, the sound test; the folder away again; by its result R3 on a test project.
5. R5 after its design, review and screens.

Each release is its own small branch from `main` with only its files. After any change of the app: the number of the version, and a look that phones really got it.

## Risks that stay

| Risk | |
|---|---|
| No Privacy Notice for the app, which is live and keeps accounts, walks, tickets and, for meetings, positions | Not new, but it grows with every new person |
| Accounts that founded a family cannot be deleted | Question R. A Privacy Notice must not promise what the database refuses |
| Everything of iPhone | Tested in Chrome only. The owner's look at 127 is the only proof there will be |
| Migrations in the files and in the live database have different numbers | [Checklist](../supabase/DEPLOYMENT_CHECKLIST.md#numbers-of-the-migrations). By hand, one by one |
| The test project was made on 31 December | It has the same files, but not the eight old rules that exist only in the live one |
