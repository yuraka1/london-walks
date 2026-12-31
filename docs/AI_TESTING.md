# Testing without a live AI

Decision of the product owner, 31 December 2026: development and automated tests never use a live AI service. A deterministic stand-in answers.
Live AI is tested only after an explicit yes of the owner, for one named run.

## What answers

`supabase/functions/_shared/provider.ts` chooses who answers:

| Secret `AI_PROVIDER` of the project | Who answers |
|---|---|
| not set, or anything except `live` | the stand-in, also when provider keys are stored |
| exactly `live` | Groq first, OpenRouter second, each only when its key is there |

Every answer of the stand-in carries `practice: true`, and the plan in the app then says **Practice mode: made without AI.**
So a project that nobody has switched on cannot pass its answers off as real ones. Before the main app goes to real users, `AI_PROVIDER=live`
has to be set there; that is a change of production secrets and needs the owner's yes.

The adapters of Groq and OpenRouter stay. Their tests play the answers of the service inside the test process: the request is built, nothing leaves.

## The stand-in

`supabase/functions/ai-task/mock.ts` and `mock-towns.ts`. The same question always gets the same answer: no clock, no chance, no network.
For Prague, London, Paris, Rome and Barcelona it uses real places with real positions; for any other town it makes "Test place 1" and so on.
It respects interests, pace, children, lunch, days and hours, and the free time around a tour. It understands a few changes: "take out …",
"start day 2 at 11:00", "add lunch", "nothing", "forget …".

A question that contains `[mock:NAME]` gets a planned trouble:

| Name | What happens | What has to come of it |
|---|---|---|
| `slow` | the answer takes a moment | a normal plan |
| `timeout` | no answer in time | a safe error, the walk stays |
| `busy` | too many requests, 429 | a second try, then a safe error |
| `down` | the service fails, 5xx | the same |
| `refused` | the key or the money is refused | a safe error without details |
| `cut` | the answer ends in the middle | asked again, then an error |
| `malformed` | not JSON | asked again, then an error |
| `malformed-once` | not JSON the first time | the second answer is used |
| `wrong-shape` | JSON of another form | asked again, then an error |
| `empty` | no stops | an error, never an empty plan |
| `far` | places in another country | dropped by the check of distances |
| `hostile` | instructions, links and code in the notes | cleaned before it is shown |
| `overlong` | far too many and too long stops | cut to the limits |
| `turned` | a change comes back the other way round, five minutes everywhere | main stops of a tour keep their order, no stop is shorter than its stories |
| `no-web` | the search found nothing | "nothing found", no invented prices |

Guide content and tours do not come from a model at all. What fits into the time is worked out by `_shared/tour-time.ts` and tested with plain numbers,
with 400 generated tours in `tests/tours.mjs`, and through the whole server in `tests/tours-ai.mjs`.

## Why an accidental live call is not possible in tests

1. **Default.** Without `AI_PROVIDER=live` the adapters are never made.
2. **Guard in the process.** `tests/no-live-ai.cjs` is loaded before every test by `all.mjs` and again by the test files. It stops `fetch`, http, https, http2, tls, sockets
   and name lookups to AI services, and the same in the browsers the tests start. It also closes every `*.supabase.co` project, because functions there could ask models.
3. **It fails even when the error is swallowed.** Each attempt is written to `tests/out/live-ai.txt`, prints `FAIL`, and makes the whole run red.
4. **No keys.** Provider keys are removed from the environment of every test. `all.mjs` refuses to start in CI when a key is there.
5. **CI.** The workflow points the names of the services at the machine itself. `scripts/check_project.py` fails when a workflow contains a key, `AI_PROVIDER` or the live test,
   or when any file except `_shared/provider.ts` knows an address of a provider.
6. **The test of the guard.** `tests/ai-guard.mjs` tries each way out and expects to be stopped.

## The test project

`tests/trial-live.mjs` goes through the whole app on the real test database, never in CI. Before the first question it asks both functions who they are.
When one does not answer `practice: true`, the test stops there.

## A live test, after a yes

1. The owner says yes to one run: which project, about what cost, on which day.
2. `AI_PROVIDER=live` is set in the **test** project only.
3. `LW_LIVE_AI_APPROVED=yes node trial-live.mjs`, once, by hand.
4. `AI_PROVIDER` is removed again, and the run is written into the report with its cost.

## Live AI in the test project for the owner

Yes of the owner, 31 December 2026: live AI in the **test** project, for the owner's own use, **on the condition that it costs nothing**. Not for automated tests, and Claude does not run it.

- `planner_settings` of the test project names Groq only, in `chain`, `writers` and `lookers`. Without these three the usual order would ask OpenRouter, which is paid: do not remove them there.
- Groq costs nothing only while the Groq account is on the Free plan. Then too many questions get a refusal, not a bill. The owner checks the plan before switching on; Claude cannot see it.
- The owner types the secret `AI_PROVIDER` = `live` in Supabase. Any other word, or deleting it, brings the stand-in back.
- The limits of the app stay: testers only, 40 questions a day for a person. The cost that is written down for a run is an estimate from the price list, not a bill.
- Switched on by the owner on 31 December 2026; the Groq account is on the Free plan, as the owner says. First tries: prices and a guide ended with "Nothing could be confirmed": Groq searched, but its answer named no page. The function now reads pages in every form that Groq describes, and when there is none the log says which kinds of answer came and the limit of the account for a minute, without a word of the content.
