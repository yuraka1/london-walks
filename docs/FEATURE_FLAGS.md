# Switches for functions

One product, one code. What is not for everybody yet stands behind a switch, not in another version of the app. [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md) is the decision, this page says how it is built. In the test project since 31 December 2026; nothing of it is live.

## The five switches

| Name | What it opens | When off |
|---|---|---|
| `ai_planner` | Everything that asks our server for an AI answer: plan, change in words, ideas, hours, prices, guides of places, fitting in, trip plan. Passes for guests | No button that asks. The server refuses with the code `off`, before anything is counted or paid. Walks made by hand, saved and shared ones work as always |
| `legacy_manual_ai` | The old way: copy the question into ChatGPT, paste the answer, with all its fields | No field of it can be seen. The way through the server is not touched |
| `guide_discovery` | Profiles, towns, tours, series, stories, recommendations of guides | The server answers with nothing. A tour cannot be used in a plan either |
| `audio` | Sound at places and in the work of guides | Nothing to hear is named, and no file is handed out, also not by its name. Texts stay, and the time of a tour is counted without the sound |
| `creator_earnings` | The link to the demo of earnings, and its numbers. Always **DEMO, SIMULATED, NOT PAYABLE** | No link, no numbers. **It does nothing where the demo is not installed, so in the live project it cannot be on** |

Each works without the others. Two meet in one place: with `ai_planner` off and `legacy_manual_ai` on, the old way is the only one, so there is nothing to choose; with both on, who sees the old way finds “Use ChatGPT by hand” in the menu.

## Who gets it

| `who` | Means |
|---|---|
| `nobody` | off |
| `testers` | accounts in the list `app_testers`. A guest is never one |
| `everyone` | also guests. To hear sound needs an account in any case |
| `admins` | only for `legacy_manual_ai`, and the only word that counts there: accounts in the list `app_admins` |

**What is not set is off**, and so is anything that is not one of these words. A new project starts with everything off.

`legacy_manual_ai` has one more part, `on`: how it stands at first for who may see it. Each person can turn it for their own phone.

Counting visits has its own entry `counting` in the same settings, `everyone` or nothing: [COUNTING.md](COUNTING.md).

## Turning a switch

Only the owner of the Supabase project, in its SQL editor. No screen, no function and no account of the app can do it; nobody can read the list of testers. In the live project it is a production change and needs the owner's yes.

```sql
-- the planner for testers
update public.planner_settings set data = data || '{"ai_planner": {"who": "testers"}}';
insert into public.app_testers(user_id) values ('<number of the account>');
-- for everybody
update public.planner_settings set data = data || '{"ai_planner": {"who": "everyone"}}';
-- off
update public.planner_settings set data = data || '{"ai_planner": {"who": "nobody"}}';
-- the old way for the listed admins
update public.planner_settings set data = data || '{"legacy_manual_ai": {"who": "admins", "on": false}}';
insert into public.app_admins(user_id) values ('<number of the account>');
-- how it stands
select data from public.planner_settings;
```

The server follows at once. An open app learns it when it is opened again or after an hour; a button that is pressed before that gets a plain refusal.

## Values

| Switch | Test project | Proposed for the first release (the owner decides) |
|---|---|---|
| `ai_planner` | testers, in practice mode | testers |
| `legacy_manual_ai` | admins, `on: false` | admins (decided, [Q9](QUESTIONS.md)) |
| `guide_discovery` | testers | nobody |
| `audio` | everyone | nobody |
| `creator_earnings` | everyone | nobody, and it cannot be on |

A guest sees none of these in the test project, so a stop has no “Make a guide” there. Somebody who tests needs an account that is in `app_testers`; both lists are empty on 31 December 2026.

## How it is built

- Settings: `planner_settings.data` and `app_testers`, both closed tables that were there for `legacy_manual_ai` already. No second mechanism.
- `feature_on(person, name)` is the one question. `app_flags()` tells the page what is on for the person who asks, and nothing about others.
- [`20270107100000_feature_flags.sql`](../supabase/migrations/20270107100000_feature_flags.sql) puts a door before the functions of the planner, the guides and the sound: the function itself gets the ending `_inside` and is closed, the old name asks for the switch first. The functions of the server go through the same doors. When an older migration is run once more, this one has to follow.
- Page: `featureOn(name)` in `assets/js/services/ask-ai.js`. It only hides. What a phone remembers or forges opens nothing.
- A phone that has never heard of the switches and cannot reach the server says “Planning by AI cannot be reached right now” and lets people add places by hand. It asks again when the connection is back.
- **A page of version 128 needs this migration first.** Without it the page knows of no switch, and everything new, the old way too, stays off.
- `AI_PROVIDER` is another thing: it decides whether a real model or the stand-in answers. A switch never turns to a live model. [AI_TESTING.md](AI_TESTING.md)
- Way back: [`rollback/20270107_feature_flags.sql`](../supabase/rollback/20270107_feature_flags.sql), before the ways back of audio, guests, tasks and guides. Those refuse until it has run.

No key or secret is in a switch or in the page.

## A new function

1. A name here, with what is off.
2. The check in the function of the database that gives the thing out, not only in the page.
3. The name in `app_flags()`, `featureOn()` in the page.
4. A line in `tests/flags.mjs` and in `tests/flags-page.mjs`: off, testers, everyone.

When a function is there for everybody and stays, its switch goes.

## Tests

`flags.mjs`: nothing set, each switch alone and each one missing, for a tester, another account and a guest; nonsense; going round the doors; both functions of the server with keys in place; back and forth. `flags-page.mjs`: the same on the page, the old way in both states, a forged phone. `one-code.mjs`: the live and the test page are the same files but for their settings, and neither knows the other project.

## Known limits

- With the old way in use the form does not offer tours and guides of a town: a tour needs the planner. Recommendations near the way and stories at places are there.
- `plan-trip`, the first planner, is still deployed in the test project for example days. It has the same door.
