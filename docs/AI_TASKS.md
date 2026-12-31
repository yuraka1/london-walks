# Everything the app asks an AI: `ai-task`

One Edge Function answers all questions of the app. The browser sends fields, never a question for a model, and never talks to a provider. **Built and tested in `feature/trial-version`, running in the test project in practice mode. Not in the live project.** `plan-trip` is the older function of the five demo cities; the app no longer needs it for planning, it still gives the example days and prices.

## Tasks

| Task | For | Looks on the web |
|---|---|---|
| `route` | a plan from the Smart Form, with or without a tour | no |
| `change` | a change in words | no |
| `ideas` | walks from the ideas somebody has collected | no |
| `fit`, `trip` | wishes into a trip of several days and families | no |
| `hours` | opening hours of the places | yes |
| `guides` | what to see at a place | yes |
| `prices` | tickets, passes, trains | yes |

`pass` gives a guest a pass. The words of the questions stand in `tasks.ts`, on the server.

## The way of one question

1. Who asks: a session of Supabase, or the pass of a guest. `verify_jwt` is off, the function checks itself.
2. The fields are checked one by one, at most 48 KB. Unknown fields are refused.
3. `begin_ai_run` counts before anything is paid: per person, guest, address, all together, and money. The same question with the same number is answered from the database, not paid again.
4. The provider answers, or the stand-in ([AI_TESTING.md](AI_TESTING.md)). Time limits, one change to another model.
5. The answer is checked against a form. Positions, distances, days, order, links and texts are checked or cleaned in code. One chance to correct.
6. Sums, times, budget and the time of tours are counted in code, never by a model.
7. `finish_ai_run` writes provider, time, tokens, cost and the kind of trouble. No question and no wishes.

Errors have a short number that also stands in the log, and no details of the provider. A failed change leaves the walk as it was.

## Limits

They stand in `planner_settings.data` and are changed without a new version. When nothing is set:

| Name | Per | Value |
|---|---|---|
| `person_day`, `person_looks` | person and day: all, those that look on the web | 15, 12 |
| `guest_pass`, `guest_looks` | pass of a guest | 8, 3 |
| `address_day`, `guests_day` | address on the internet, all guests | 24, 60 |
| `all_day`, `month` | everybody | 100, 1000 |
| `usd_day`, `usd_month` | money | $1, $10 |

How much is free for whom is a product decision; these are only safe beginnings.

## Secrets

`GROQ_API_KEY`, `OPENROUTER_API_KEY`, and `AI_PROVIDER`: only the exact word `live` lets the function ask them. Without it every plan says "Practice mode: made without AI." The live project has none of them yet; setting them is a production change and needs the owner's yes.

## The old way with ChatGPT: `legacy_manual_ai`

Copying a question into ChatGPT and pasting the answer is still there, behind a switch. It is one of the five in [FEATURE_FLAGS.md](FEATURE_FLAGS.md); what is below is only about this one.

| | |
|---|---|
| Default | off. Normal users see only the way through the server, and no field of the old one |
| `ai_planner` off | who may see it has only the old way, without a choice |
| When on | the old buttons, texts and paste fields are back everywhere; the server is not asked |
| Where | menu, "Use ChatGPT by hand", only for those who may see it |

**Who can see the switch:** nobody, listed testers, or everybody, as `planner_settings` says. **Who can change that:** only the owner of the Supabase project, in the SQL editor. No screen, no function and no account of the app can do it.

```sql
-- for testers, off until they switch it on
update public.planner_settings set data = data || '{"legacy_manual_ai": {"who": "testers", "on": false}}';
insert into public.app_testers(user_id) values ('<number of the account>');
-- for everybody and on: a day on which the providers do not answer
update public.planner_settings set data = data || '{"legacy_manual_ai": {"who": "everyone", "on": true}}';
-- away
update public.planner_settings set data = data || '{"legacy_manual_ai": {"who": "nobody", "on": false}}';
```

Whoever sees the switch turns it for their own phone only (`lw-legacy-ai`). When the server takes the right away, the phone goes back to the normal way at the next start.

Tests: `ai-task.mjs`, `tours-ai.mjs`, `ask-page.mjs` (both ways in the page), `ai-guard.mjs`.
