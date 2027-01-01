# Places, stories and tours of guides

Requirements of the product owner, 31 December 2026. Built and tested in `develop`, running in the test project. **Not in the live project.** The app only reads: there is no screen for creators yet, and nothing can be bought.

Profiles, recommendations, series and lists: [GUIDE_DISCOVERY.md](GUIDE_DISCOVERY.md).

## The model

| Thing | Table | What it is |
|---|---|---|
| Place | `guide_places` | A physical location: position, address, opening hours, `visit_minutes` for being there without listening to anything. It may point to a place everybody knows (`osm`), or be one that only a guide knows |
| GuideContent | `guide_content` | A story to read or a sound to hear at one place: language, audience, `seconds`, and when it is taken in (`heard`). Sound points to the audio of step 1; its files and versions stay where they are |
| Tour | `guide_tours`, `guide_tour_parts` | An ordered list. Each part is a place, or one content at a place, and is needed or can be left out. A tour may give a place another visit time |
| Access | `guide_access` | One person or one family has one tour, place or content, from a time and, if wanted, until a time |

Why places of guides are not in `places`: that list goes to everybody who plans nearby. The place of an exclusive tour must not.

What has been published is withdrawn, never deleted, and corrected only with a name and a reason, kept as a version in `guide_history`. Each content and tour belongs to accepted creator terms.

## Who sees what

One function decides, `guide_may`. The tables are closed; the app has three functions, `guide_tours_near`, `guide_tour` and `guide_here`, for guests too.

| | Public | Exclusive, no access | Premium, no access | With access |
|---|---|---|---|---|
| Tour in the list | yes | **not shown at all** | title, "It cannot be opened yet" | yes |
| Words of a story | yes | no, not even the title | no, only title and length | yes |
| Sound | with an account | no | no | with an account |
| Place that is not public | – | not given, and not said that it is there | not given | yes |

"Not found" is the answer for a tour that is not there and for one that is closed. Premium has no price and no button to buy. A person gets access only by a line in `guide_access`, written by the owner of the project in SQL.

Shared walks, copies and trips follow the same rule since [CLOSED_CONTENT.md](CLOSED_CONTENT.md), which also says how access is given and taken back and how published work is corrected.

## Time

Two numbers are stored apart: `visit_minutes` of the place and `seconds` of the content. What a stop takes is counted, never stored by hand:

```
stop = max(visit, content heard here) + content apart + max(0, content heard on the way - the walk to it)
```

| `heard` | Meaning | Costs time |
|---|---|---|
| `here` | while looking at the place | only when it is longer than the visit |
| `apart` | needs full attention, before or after the visit | all of it |
| `way` | on the way to the place | only what the walk is too short for |

The same content in two parts of a tour counts once. Example of the demo tour: the clock has 15 min of visit, 2 min of a story while looking and 5 min apart: 20 min, not 22.

## How a tour becomes a plan

`supabase/functions/_shared/tour-time.ts`, without a model. The same tour and hours always give the same plan.

1. Needed parts first, in their order. They are not moved, not cut and not left out. In a trip of several days the tour goes on the next day when a day is full.
2. Parts that can be left out come back one by one, the one that costs least first, while everything still ends in time and no door closes.
3. The rest is listed under **Left out**, each with its reason: "it needs 25 min more than you have", "Prague Castle closes at 17:00", "sign in to hear it". A closed part is not named, and it is not said that there is one.
4. When even the needed parts do not fit, or a needed place is closed, they stay and the plan warns. The app does not decide for people what of a tour to give up.
5. The model gets only the free time around the tour, for lunch and other stops, and the names of the tour's places so that it does not name them again. When it fails, the tour alone is still a plan.
6. A plan without a tour takes in open stories of its places, when there is time.

Walking times are the estimate of the planner, a straight line and a bit more. The app recounts them when the walking line has come.

**Changes in words.** A needed stop is not taken out or moved in front of another one; the app says which stop stayed. No stop gets shorter than its stories. By hand a person may do all of it, after a word of warning.

**What a model sees.** Names of places, never the words of a story, the name of a guide or a file. Names of places of an exclusive tour do go to the provider when somebody with access plans or changes it.

## Files

| Part | File |
|---|---|
| Tables, access, functions | `supabase/migrations/20270105100000_guide_content.sql`, back: `supabase/rollback/20270105_guide_content.sql` |
| Time and order | `_shared/tour-time.ts`, `_shared/way.ts` |
| Tour in the planner | `ai-task/tours.ts`, `followTour` and `change` in `ai-task/tasks.ts` |
| App | `assets/js/features/tours.js`, places where it is used in `planner.js`, `order.js`, `guide-screen.js`, `cloud.js` |
| Demo | `supabase/trial/tours.sql`: 7 places in Prague, 9 stories, one public, one exclusive and one premium tour |
| Tests | `tours.mjs` (rules, access, 400 generated tours), `tours-ai.mjs` (whole server), `tours-page.mjs` (the app), `access.mjs`, `trial-live.mjs` (test project) |

## What is not there

- No screens for creators, no check of content before it is published, no price, no purchase. Shares of income: only a [demo](CREATOR_EARNINGS.md).
- Opening hours of a guide's place are typed in by hand; nobody checks them later.
- The order of a tour is not protected when a whole trip of several families is arranged anew.
- No real content: everything in the test project is a demonstration.
