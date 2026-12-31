# Finding guides and what they recommend

Requirements: [GUIDE_REQUIREMENTS.md](GUIDE_REQUIREMENTS.md), part A. Places, stories, tours and access: [GUIDE_CONTENT.md](GUIDE_CONTENT.md). Money: [CREATOR_EARNINGS.md](CREATOR_EARNINGS.md). State of 31 December 2026: built and tested in `feature/trial-version`. **Not in the live project.**

## What a person can do

| | How |
|---|---|
| Find guides | While making a plan, and beside a plan: "Guides in Prague" |
| Look at a guide | Name, about, what they are good at, places, languages; tours, stories, series, lists and recommendations. Numbers are counted from what is published |
| Read why a place is recommended | The guide's own words under their name. A line made by a model is called so and never stands under the name of a guide |
| Several guides at one place | Each with their own words, side by side. Nobody is "the best" |
| Put a recommended place into a plan | "Add to this plan" tries it first: when it fits, what gets later, what would close. Nothing the person has is moved or taken out |
| Keep it for later | Goes to the ideas of the family |
| Go on from there | Other work by the same guide, other guides at the same place, the series a story belongs to |
| Follow a series | Parts in their order, a tick for those opened. The ticks stay on the phone |

## Data model

Built on the tables that were there. No second creator, place or tour.

| Thing | Table | New? |
|---|---|---|
| Guide profile | `creators` | New columns: `about`, `good_at`, `regions`, `langs`, `published_at`. No date: no page |
| Recommendation | `guide_recommendations` | New. One guide, one place (common, or of a guide), their words, how long, best time, tags. One for each place and language |
| Series, list | `guide_tours.kind` | New value beside `tour` and `route` |
| Parts | `guide_tour_parts` | New: a part may be a recommendation or another tour |
| Who made what | terms of each part | A tour of one guide with a story of another names both |

Rules in the database: a recommendation belongs to accepted terms of the same guide; what is published is withdrawn, not rewritten; a series holds stories, a list holds recommendations and tours.

Functions for the app, also for guests: `guide_profile`, `guide_story`, `guide_area`, `guide_recommended`. The tables are closed.

## Rules of showing

- **Order.** Beside a plan: what stands at its places first, then the nearest. Guides of a city: those who write in the language of the person, then who has more published, then by name. Recommendations: the order the guide gave. The same data give the same order. No paid place, no "popular".
- **Nothing is made up:** no ratings, followers or numbers of listeners, because nothing counts them. No badge "verified", because nobody verifies yet.
- **Exclusive** work of a guide is not on the profile of somebody without access, not in the counts, not beside a place. **Premium** shows a title and length.
- A guide without `published_at` is not found, by name or by number.

## Tests

`tests/guides.mjs`: the database. `tests/guides-page.mjs`: the app in a browser. `tests/access.mjs`: closed tables, functions, two people. `tests/trial.mjs`: demo in and out.

## Later

| What | Why not now |
|---|---|
| Ratings | There is no model of ratings. Proposal: one line for a person and a content or tour they have finished, never for places in general; shown from a smallest number on; a guide cannot rate themselves. Needs a decision: [Q7](QUESTIONS.md#q7-guides-money-and-trust) |
| Following a guide | Needs notifications and a Privacy Notice |
| Screens for guides, checking before publishing | [Q6 C](QUESTIONS.md#q6-places-stories-and-tours-of-guides) |
| Photos | Rights and storage; now the letters of the name |
| Verified guides | Somebody has to verify, by a rule |
