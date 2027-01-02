# The twelve journeys, and what shows each

State of `develop` on 2 January 2027, after the check of every journey against the code. **Done** means a person can go the whole way in the app, and a test shows it in a browser with the real functions and a local database. Nothing here was tried on a real iPhone, and no live AI was asked.

| | Journey | State | Shown by |
|---|---|---|---|
| A | Discover: first screen, ready walks, near me | Done | `home-page.mjs`, `journeys.mjs family` |
| B | A town and its places | Done | `home-page.mjs` |
| C | The form and the plan: right, broken, empty and late answers, again with the same fields | Done, practice mode | `planner-page.mjs`, `ask-page.mjs`, `ai-task.mjs`, `journeys.mjs family, trouble` |
| D | Changing: add, take out, order, **replace**, set time, **pace**, work out again, undo; in words and by hand | Done. New: "Replace" at a stop | `journeys.mjs family`, `planner-page.mjs`, t10 to t26 |
| E | Guides, tours, collections | Done with demo content, named "Demo" | `guides-page.mjs`, `tours-page.mjs` |
| F | Hours, tickets, budget | Done; each number with its page and its date, or "about" | `planner-page.mjs`, `journeys.mjs family` |
| G | Save, open again, share, copy, links that ended | Done. Who it is from and a new link come with the invitations | `journeys.mjs sharing, trouble`, t26 |
| G | **Private invitations** | Built, waits in `later/`, not in release 132: two migrations wait for review | `invites-page.mjs`, `journeys.mjs invitation`, `invites.mjs` |
| H | Start a walk | Done | `journeys.mjs walk` |
| I | On the way: now, next, the whole day, when plans change | Done | `journeys.mjs walk`, t30 and after |
| J | Stories and sound | Done with demo content | t87, `audio.mjs`, `guides-page.mjs` |
| K | A child's own link | Done | `child-page.mjs`, `child.mjs`, `journeys.mjs child` |
| L | The end, and the walk once more | Done. New: "End the walk" at the last stop, one line on what the day was, "Walk it again" | `journeys.mjs walk` |

## What was missing and was built

1. **Private invitations had no screens.** The app still sent one link for everybody. Now: [INVITE_SCREENS.md](INVITE_SCREENS.md).
2. **A walk that was over could not be used again.** The list offered "Go" for a walk with every stop visited. Now it says "Done" and offers "Again": a new walk with the same places, without marks, day, set times, opening hours and the link to a trip. Notes come along and can be looked through. The old one is not touched. `features/again.js`.
3. **The last stop was a dead end.** The walk could be ended only in the menu. Now there is a button, and a line with the day, the times and the number of places. No distance is claimed.
4. **A place could not be replaced in one step.** "Replace" looks for the new place and gives it the turn, the day, the time and the length of the old one. Undo brings the old one back.
5. Practice mode understands "replace … with …", "slower" and "faster".
6. A link that ended said "turned off". It says now that it does not work any more.

## What stands in for the services

Nothing was put in the place of a live service in the app. A stand-in is chosen on the server or given by the test.

| Service | Where to change it | Stand-in |
|---|---|---|
| Plan, change, hours, prices, guides in words | `supabase/functions/_shared/provider.ts`, secret `AI_PROVIDER` | `ai-task/mock.ts`: the same answer every time; 15 kinds of trouble by name, `[mock:timeout]` |
| Towns and places | `findTowns`, `placeChoices`; `nearby-places` | `tests/app-server.mjs`: a few real towns and places |
| Ways on foot | `services/walk-server.js` | no answer: times are estimated, and called "about" |
| Weather, money | `features/weather.js`, `core/tickets.js` | the same file of the tests |
| Guides, tours, stories, sound | tables of the database | `supabase/trial/*.sql`, named "Demo" |
| Saving, sharing, invitations, children | functions of the database | the real ones, in a local database |
| Payment, credits | not there | not there |

Credits of a family: only [described](AUDIO_AND_CREDITS.md). No balance is shown, also no demo one, because nothing could be done with it.

## Running it

```
cd tests
node --experimental-strip-types journeys.mjs                      # all six, about three minutes
node --experimental-strip-types journeys.mjs walk ./pictures      # one part, with pictures
node --experimental-strip-types invites-page.mjs
JOBS=2 node all.mjs                                               # everything
```

## Open

- A real iPhone: sound with a locked screen, putting it on the home screen, no connection, a child's link.
- The review of the two migrations; until they are applied the live app keeps the old link of a crew.
- The form has no field for where the walk ends. Decided ([Q14 D](QUESTIONS.md#q14-the-whole-way-through-the-app-and-six-questions)): it is set, changed and taken back on the plan, under "Finish".
- A guest has room for one walk on the phone: before "Walk it again" the app asks whether to save the old one.
- Quality of plans with a real model over many towns has not been measured.
