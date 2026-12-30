# The planner on the server: `plan-trip`

The first slice of [AI_BACKEND_MIGRATION.md](AI_BACKEND_MIGRATION.md) (M1). **It is not deployed, its migration is not applied, and the app does not call it.** The app keeps asking ChatGPT by copy and paste until the owner decides otherwise.

## How it works

1. The page sends the form (version 1) with the session of the person and a number it makes up for the question.
2. The session is checked with Supabase Auth, the form is checked field by field, at most 8 KB. Unknown fields are refused. The start is rounded to about a kilometre.
3. `begin_ai_run` counts the plan before anything is paid: 5 a day for one person, 100 a day and 1000 a month for all, one at a time. The same number with the same question gives the same plan back for a week, without paying.
4. The model gets the wishes and a list of places. It answers only with numbers of places, minutes and a short note.
5. Code makes the plan: names, positions, hours, prices and sources come from the list; times, ways, sums and the budget are counted. A place that is not in the list, a closed one, a day that does not fit, a price or a link in a note: refused. The model gets one chance to correct itself.
6. `finish_ai_run` writes provider, model, time, tokens, cost and the kind of trouble. Neither the question nor the words of the model are kept.

The plan is given back, not saved: the person looks at it first, and the app saves it with the functions it has. So a plan never overwrites a walk.

The answer differs from the shape suggested in [AI_BACKEND_MIGRATION.md](AI_BACKEND_MIGRATION.md#6-output-schema-and-validation): the way from the stop before stands in the stop (`way`) and is not a stop of its own; costs are always for the whole group; `hours` says whether they are known; the country is left out. A preferred finish point is not in the form yet.

**Guests** cannot use it: the function asks for a session, and `ai_runs` counts by account. What would change for them is in [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md#proposal-for-the-technical-design).

What is not known is said: `hours: "unknown"`, `estimatedCost: null`, `budget.status: "incomplete"`. Ways are always `"estimated"`: a straight line and a bit more, no timetable.

## Files

| File | |
|---|---|
| `ask.ts` | the form and its limits |
| `places.ts` | where places come from. Now: 14 places of one city by hand, without prices and hours |
| `provider.ts` | who writes: `mock`, `groq`, `openrouter`. Another one that speaks chat completions is one line |
| `plan.ts` | the question, the check of the answer, times and sums |
| `index.ts` | the way through all of it |
| `20261231130000_ai_runs.sql` | the table and its two functions, only for the service role |

## Settings

`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`; for the cost `AI_PRICE_IN` and `AI_PRICE_OUT`, dollars for a million tokens. With `AI_PROVIDER=mock` no key is needed and nothing is paid. The owner puts them into Supabase → Edge Functions → Secrets.

## To try it (each step with the word of the owner)

1. Apply `20261231130000_ai_runs.sql`, set `AI_PROVIDER=mock`, deploy the function with its five files, `verify_jwt` off like the others.
2. Call it with a session from the app. Then a provider with a key.

Way back: delete the function; the last lines of the comment in the migration drop the table.

## Decisions of the owner before the next step

1. **Provider and account.** Free levels change and may use what is sent for training; the wishes of a family go there.
2. **Where places come from.** Google Places costs a request for each search and does not allow keeping most of what it says. Without a source for a city there is no plan for it, on purpose.
3. **What a plan may cost** and how many a person gets.

After that: the form in the app (M2), `modify-trip` for one change in a plan that is there, and `revalidate-trip` for hours and prices shortly before the day. They use the same parts and have not been started.
