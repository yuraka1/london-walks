# The planner on the server: `plan-trip`

**Older than [`ai-task`](AI_TASKS.md), which plans for the app now, for any town.** This one still gives the example days, their prices and passes of the trial. Like `ai-task` it answers with the stand-in unless `AI_PROVIDER` is exactly `live`.

The first slice of [AI_BACKEND_MIGRATION.md](AI_BACKEND_MIGRATION.md) (M1). **In the live project it is not deployed, its migrations are not applied, and the live app does not call it.** It runs in the test project of the [trial version](TRIAL.md), with guests, Groq and OpenRouter, changes in words, example tickets and five demo cities.

## How it works

1. The page sends the form (version 1) with the session of the person and a number it makes up for the question.
2. The session is checked with Supabase Auth, or the pass of a guest with its fingerprint in the database. The form is checked field by field, at most 8 KB. Unknown fields are refused. The start is rounded to about a kilometre.
3. `begin_ai_run` counts the plan before anything is paid: the limits stand in `planner_settings`, [the ones of the trial](TRIAL.md#4-ai-providers-models-limits), one at a time. The same number with the same question gives the same plan back for a week, without paying.
4. The model gets the wishes and a list of places. It answers only with numbers of places, minutes and a short note.
5. Code makes the plan: names, positions, hours, prices and sources come from the list; times, ways, sums and the budget are counted. A place that is not in the list, a closed one, a day that does not fit, a price or a link in a note: refused. The model gets one chance to correct itself.
6. `finish_ai_run` writes provider, model, time, tokens, cost and the kind of trouble. Neither the question nor the words of the model are kept.

The plan is given back, not saved: the person looks at it first, and the app saves it with the functions it has. So a plan never overwrites a walk.

The answer differs from the shape suggested in [AI_BACKEND_MIGRATION.md](AI_BACKEND_MIGRATION.md#6-output-schema-and-validation): the way from the stop before stands in the stop (`way`) and is not a stop of its own; costs are always for the whole group; `hours` says whether they are known; the country is left out. A preferred finish point is not in the form yet.

**Guests** ask with a pass that ends after 24 hours and has limits of its own: way A of [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md#proposal-for-the-technical-design).

What is not known is said: `hours: "unknown"`, `estimatedCost: null`, `budget.status: "incomplete"`. Ways are always `"estimated"`: a straight line and a bit more, no timetable.

## Files

| File | |
|---|---|
| `ask.ts` | the form and its limits |
| `places.ts` | where places come from. Now: the demo places of the database, 80 in five cities |
| `provider.ts` | who writes: `mock`, `groq`, `openrouter`. Another one that speaks chat completions is one line |
| `plan.ts` | the question, the check of the answer, times and sums |
| `index.ts` | the way through all of it |
| `20261231130000_ai_runs.sql`, `20270103100000_guest_planner.sql` | the tables and functions, only for the service role; `save_walk_once` for people who are signed in |

## Settings

`GROQ_API_KEY` and `OPENROUTER_API_KEY`; a provider without a key is left out. Models, their order and prices stand in `provider.ts` and can be replaced by `planner_settings.data.chain`. They are asked only when `AI_PROVIDER` is exactly `live`; otherwise the stand-in answers and nothing is paid. The owner puts them into Supabase → Edge Functions → Secrets.

## To try it (each step with the word of the owner)

1. In a test project as [TRIAL.md](TRIAL.md#6-setting-it-up-again-and-the-way-back) says. In the live one nothing of it is approved: it would need both migrations and a source of real places. Deploy the function with its five files, `verify_jwt` off like the others.
2. Call it with a session from the app. Then a provider with a key.

Way back: delete the function; the last lines of the comment in the migration drop the table.

## Decisions of the owner before the next step

1. **Provider and account.** Free levels change and may use what is sent for training; the wishes of a family go there.
2. **Where places come from.** Google Places costs a request for each search and does not allow keeping most of what it says. Without a source for a city there is no plan for it, on purpose.
3. **What a plan may cost** and how many a person gets.

The form in the app (M2) and changes of a plan are there in the trial, as tasks of the same function. `revalidate-trip` for hours and prices shortly before the day has not been started.
