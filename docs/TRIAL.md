# The trial version

Not a product of its own: the same code as the app, with the settings of the test project ([ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md)). What is unfinished stands behind [switches](FEATURE_FLAGS.md), and [how they stand here](FEATURE_FLAGS.md#values). Branch `develop`. Nothing of it is live: `main`, the live page and the live Supabase project are untouched. The trial costs nobody anything: no payment, no credits, no subscription, no royalties, and no way to buy.

**Since 31 December** the trial uses `ai-task` for plans, changes and prices of any town ([AI_TASKS.md](AI_TASKS.md)), has demo tours and stories ([GUIDE_CONTENT.md](GUIDE_CONTENT.md)), and runs in **practice mode**: a stand-in answers, no live AI is asked ([AI_TESTING.md](AI_TESTING.md)). What is written below about real models was seen before that decision.

## Contents

1. [What was there and what was missing](#1-what-was-there-and-what-was-missing)
2. [How the trial is made](#2-how-the-trial-is-made)
3. [Opening and testing it](#3-opening-and-testing-it)
4. [AI: providers, models, limits](#4-ai-providers-models-limits)
5. [Demonstration data and taking it away](#5-demonstration-data-and-taking-it-away)
6. [Setting it up again, and the way back](#6-setting-it-up-again-and-the-way-back)
7. [What was tested](#7-what-was-tested)
8. [What does not work or is switched off](#8-what-does-not-work-or-is-switched-off)
9. [Decisions for the owner](#9-decisions-for-the-owner)

## 1. What was there and what was missing

Seen in all branches on 30 December 2026; the newest were `main` 9a72719 and `feature/backend-ai-modularisation-plan` 996c50f, from which this branch starts.

| Part | Before | Now in the trial |
|---|---|---|
| Form, list of stops, days, map, times, walk mode | works | reused as it is |
| AI | copy a question into ChatGPT and paste the answer | asked in the app through a server function |
| `plan-trip` | first slice: only signed in, one provider, one city | guests, Groq and OpenRouter, five cities, changes in words |
| Opening the app | only after signing in with Google | without an account |
| Budget | none | per group and person, counted by the server |
| Tickets | prices pasted from ChatGPT | example prices from the server, same screens |
| Saving, opening again, days, sharing, taking a link back | works | reused; saving before there is a family is new |
| Invitations to a trip | built, waiting for approval | switched off |
| Audio | list and player, no sound | seven free samples |
| **Unsafe if just opened to guests** | `nearby-places` with a paid key, functions without a session check | not in the trial; a guest has a pass with limits and nothing else |

## 2. How the trial is made

The trial and the live app are the same files. [`assets/js/app/config.js`](../assets/js/app/config.js) says which one it is; [`scripts/build_trial.mjs`](../scripts/build_trial.mjs) writes the other block and copies the app into a folder. The script stops when the live project is still named anywhere.

| Part | File |
|---|---|
| Form, plan, change in words, budget, tickets, signing in | `assets/js/features/planner.js`, `assets/css/planner.css` |
| Guest, saving once after signing in, signing out | `assets/js/services/cloud.js` |
| Planner on the server | `supabase/functions/plan-trip/`, see [PLAN_TRIP.md](PLAN_TRIP.md) |
| Passes, limits, `save_walk_once`, answers of the form beside a walk | `supabase/migrations/20270103100000_guest_planner.sql` |
| Demo data, sound, accounts, installing, cleaning | `supabase/trial/` |

**A guest** gets a random pass that ends after 24 hours. The database keeps its fingerprint, not the pass. With it one can only plan, change, count and look at example tickets; tables give nothing. The plan stays on the phone until somebody saves it.

**Saving** asks to sign in, then `save_walk_once` makes the walk (and a family, when there is none) in one step. The phone keeps a number for this save, so a double tap or a lost answer still makes one walk. A saved walk changes only with a tap on Save.

**Signing in** has two ways: Google, or a made-up name and a password. The name and password need no real address. Do not use them for the live app: there is no way to get a forgotten password back.

**Google in the trial.** The trial never had it before: the window was written with names and passwords in its place from the start (commit `47b0fa5`), so that the Google settings of the live app stay untouched. The button is there now, and it works as soon as the test project knows Google. **On 31 December 2026 it does not**: `/auth/v1/settings` of the project `irxwvjjonyzqsvgiycdm` says `google: false`. Until then the button says so in words and the trial account works. What the owner sets, once:

1. Google Cloud → Google Auth Platform → Clients → a client of its own for the trial, kind *Web application*. *Authorised redirect URI*: `https://irxwvjjonyzqsvgiycdm.supabase.co/auth/v1/callback`. The client of the live app stays as it is.
2. Supabase, the **test** project → Authentication → Sign In / Providers → Google: switch it on, put in the client ID and the secret. The secret goes only there, never into the page, Git or a chat.
3. The same project → Authentication → URL Configuration → Redirect URLs: `https://yuraka1.github.io/any-walks-trial/`.

With Google the test project gets a real name and email address. `supabase/trial/cleanup.sql` deletes accounts by the address of the trial (`@trial.anywalks.test`), so accounts made with Google are deleted by hand: Authentication → Users.

## 3. Opening and testing it

**The page has no address yet.** It needs a place of its own ([decision 1](#9-decisions-for-the-owner)). The server side is running. The functions let only pages of `https://yuraka1.github.io` in.

When the page is there:

1. Open it in Safari. Do not sign in. Choose Prague, press “Make the plan”.
2. Look at the map, the times and the sum. Open “Tickets”.
3. Write a wish under the sum, for example “take out the longest visit”. Try “Undo”.
4. Press “Save”. Make up a name and a password you use nowhere else. Do not use a real name.
5. Open “My walks”, open the walk again. Share it, open the link in a private window, then turn the link off.
6. Open “Listen” on Prague Castle. Lock the phone and see what happens.
7. Add the page to the home screen and do steps 1 to 4 again.

8. In the form choose Prague and the tour “Demo: The way of the kings”, four hours. Look at “Left out”. Write “take out Charles Bridge”: it has to stay.
9. Open a place of the tour and read its story.

What to write down: phone, version of iOS, step, what you saw, a picture.

## 4. AI: providers, models, limits

*Only with `AI_PROVIDER=live`, which is not set. Limits of `ai-task`: [AI_TASKS.md](AI_TASKS.md#limits).*

| Order | Provider | Model | Tried for real |
|---|---|---|---|
| 1 | Groq | `openai/gpt-oss-120b` | yes, a plan in 2 to 5 seconds, about $0.001 |
| 2 | OpenRouter | `openai/gpt-oss-120b` | yes, about 8 seconds; also happened by itself during the tests |
| 3 | OpenRouter | `google/gemma-4-31b-it` | yes, forced |

- The order can be changed without a new version: `planner_settings.data.chain`.
- At most 4 calls for one question, 25 seconds for one call, 70 in all. OpenRouter is told to use only providers that do not keep the data.
- The answer has to fit a strict form and may name only places of the list. **Names, positions, hours, prices, ways and sums come from the database and from code, never from the model.** What it says it has changed is compared with what has changed.
- When nothing answers, the app says so, keeps the plan and the answers, and offers an example day that needs no AI.
- Keys: `GROQ_API_KEY` and `OPENROUTER_API_KEY` in the secrets of the test project only.

| Limit | Value |
|---|---|
| One pass | 15 questions |
| One address on the internet a day, all its guests | 60 |
| All guests a day | 200 |
| One account a day | 40 |
| Everybody a day / a month | 400 / 4000 |
| Money a day / a month | $1 / $5, then nobody can ask any more |

They stand in `planner_settings` and can be changed there.

## 5. Demonstration data and taking it away

| What | How much | How to know it |
|---|---|---|
| Cities | Prague, London, Paris, Rome, Barcelona | table `demo_cities` |
| Places | 80, sixteen in each city, four of them places to eat | table `demo_places`, `status: "demo"` |
| Example days | 5, one in each city | in `demo_cities` |
| Tickets, passes, city transport | for every city, adults and children | shown as “Example prices” |
| Sound | 7, a computer voice | creator “Demo voice”, terms “Demo terms”, titles “Demo: …”, places `N9000000000…` |
| Accounts | made by testers | addresses end with `@trial.anywalks.test` |

Sights and their positions are real, so that the map makes sense. **Hours, prices and lengths are examples that nobody has checked.** Places to eat are invented and called “Example café”. Example groups are not stored: the form counts people, it does not ask for names.

- **Tours:** `supabase/trial/tours.sql`: 7 places in Prague, 9 stories, a public, an exclusive and a premium tour, all called “Demo”, by “Demo guide”. The cleanup takes them away too.
- **Guides:** `supabase/trial/guides.sql`: four invented guides, one of them not published, six recommendations, a series and a list.
- **Earnings:** `earnings.sql` and `earnings-demo.sql`: invented agreements and sales. DEMO, SIMULATED, NOT PAYABLE. On the profile of a guide: “Demo earnings”. [How it counts](CREATOR_EARNINGS.md)
- **Put in:** `supabase/trial/seed.sql`, `audio.sql`, then one POST to the function `trial-audio`. Made from `demo.mjs` and `make_audio.mjs`.
- **Take away:** run [`supabase/trial/cleanup.sql`](../supabase/trial/cleanup.sql) in the SQL editor of the test project. It removes the demo places, the demo sound, passes, trial accounts and their walks, and nothing of anybody else; a real family that let a trial account in stays. It can be run again. The sound files stay in Storage: bucket `audio`, folders `d0000000-…`, delete them by hand.

## 6. Setting it up again, and the way back

Only in a test project, never in the live one.

1. Make an empty Supabase project. Put `GROQ_API_KEY` and `OPENROUTER_API_KEY` into Edge Functions → Secrets.
2. Put the number of the commit into `v_commit` in `supabase/trial/install.sql` and run the file in the SQL editor. It stops when the project is not empty.
3. Deploy `ai-task` and `plan-trip`, and from `supabase/trial/functions/` `trial-account` and `trial-audio`, all with `verify_jwt` off: they check who asks themselves. Call `trial-audio` once.
4. Put the address and the public key of the project into `TRIAL` in `scripts/build_trial.mjs`, run `node scripts/build_trial.mjs <folder>`, and publish the folder.

**Way back.** Page: publish the folder of the commit before. Function: deploy it from the commit before. Database: `supabase/rollback/20270103_guest_planner.sql`, then `20261231130000_ai_runs.sql` again; saved walks stay. All of it at once: pause or delete the test project. To stop only the AI: `update planner_settings set data = data || '{"all_day": 0}'`.

## 7. What was tested

| Test | How |
|---|---|
| `tests/plan-trip.mjs` | the server function with stand-ins for the models |
| `tests/trial.mjs` | saving once, limits, demo data in and out, on a local database |
| `tests/planner-page.mjs` | the built page with the real function and a local database |
| `tests/trial-live.mjs` | the built page with the **real** test project in practice mode, 31 December: every check passed. By hand, never in CI. It stops when the project would ask a live AI |
| Switches in the test project | 31 December, by hand: all five on, the whole way passed; all five off, both functions answered 503 `off`, guides and earnings answered nothing, the closed functions refused; then on again |
| everything before | `cd tests && node all.mjs` |

| No. | What was asked for | Result |
|---|---|---|
| 1–3 | A guest opens the app, gets a plan, sees it in the app | passed, live |
| 4 | Places on the map | passed, live: the pins. Map pictures and walking lines come from other servers that this computer cannot reach |
| 5 | Time, way and budget fit together | passed, live |
| 6 | Change in words | passed, live |
| 7 | Trouble with the AI does not lose the plan | passed: busy, no answer, no connection |
| 8 | Save after signing in without writing again | passed, live |
| 9 | Open again and change | passed, live |
| 10–11 | A shared walk is only to look at; bad links open nothing | passed, live. A link that ran out: only on the local database |
| 12 | Tickets are called examples | passed, live |
| 13 | Phones | Chrome at the size of an iPhone. **A real iPhone: not tested** |
| 14 | Nothing else broke | see the run of all tests in the report |
| 15 | No way to pay | passed |
| 16 | Demo content can be taken away | passed, live: on 30 December the cleanup took everything out of the test project, and the demo was put in again |
| 17 | No secrets in the page or in Git | passed |
| 18 | Tests pass | see the report |

## 8. What does not work or is switched off

- **No address for the page yet**, so nobody but the tests has opened it.
- **Not tried on an iPhone.** Sound with a locked screen and the home screen icon can only be seen there.
- In practice mode only Prague, London, Paris, Rome and Barcelona have real places; another town gets “Test place 1” and so on.
- Example prices, hours and tickets, or prices of the stand-in. No partner, no booking, no commission.
- Ways between stops are estimates. The line on the map comes from a public server; when it does not answer, a dashed straight line is shown and called estimated.
- Switched off: invitations and trips with friends, search for more places, guides written by ChatGPT, train tickets, notifications.
- Both apps stand on one site. The live version 127 throws away the offline copy of the trial when it updates itself; the trial makes it again at the next opening. Walks are not touched.
- Sound only after signing in, because the rules for files ask for an account.
- A forgotten trial password cannot be restored: make another account.
- The page for creators is not a part of the trial and stays unpublished.

## 9. Decisions for the owner

1. **Where the page stands.** Recommended: a separate public repository `any-walks-trial` with GitHub Pages. It is free, the live site is not touched, and the address is `https://yuraka1.github.io/any-walks-trial/`.
2. **Who gets the link**, and for how long. Recommended: five to ten people for two weeks, then the cleanup.
3. After the trial: Google or another way to sign in for new people, a source of real places and prices, and how much a guest may ask for free. These are product decisions and are not made here.
