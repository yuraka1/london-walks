# The first screen, the town, and arriving

What a person sees first, how the three ways lead to the pages that were there before, and what is still missing. Built in `develop`, not released.

The code: `assets/js/features/home.js`, `assets/css/home.css`. The tests: `tests/home-page.mjs`.

## One destination

There is one: the "Where?" of the new walk, kept on the phone as `lw-new-walk`. The form, the tours and the guides always read it. It got four more fields, and nothing beside it was made.

| Field | What it is |
|---|---|
| `where` | the name of the destination, as before |
| `town` | its point on the map; counts only while its name is the same as `where` |
| `towns` | the last eight towns that were chosen, newest first, for "I've arrived" and "Your places" |
| `arrived` | the town and the day of a "Yes, I've arrived" |
| `near` | "near me" for one walk, as before. It no longer erases the town: after half an hour the town is back |

Only `chooseTown()` sets it, and only after a tap. Opening a saved walk does not change it, and changing it does not touch a saved walk: a walk has a town of its own (`lw-route-meta.city`, `family_routes.city`). When a person signs out, it is erased with everything else of the account.

## The integration map

| Page that exists | Where in the code | How one gets there from the first screen | How it knows the destination | Did it filter by town before? | What was missing, and what was done |
|---|---|---|---|---|---|
| New walk, the form | `screen-route` without a walk, `new-walk.js` | Town → "Make a walk"; arrived → "Make a walk for today" | `where` | yes | It was the first screen. Now it is the page behind a button, and "‹" goes back to where one came from |
| Places | page of a place, `placePage` in `discover.js` | Town or "Around you" → a place on the map or in the list | the place brings its town | – | There was no list of places outside a walk. New: `placesOf()`, from known places of the app and OpenStreetMap |
| Adding a place to a walk | `addPlace` in `discover.js` | On the page of the place | an empty walk takes over the town | – | For a place far from the open walk there was no way on. New: "Start a new walk with this place", which asks to save the open one first |
| Adding a place by hand | `addStop` in `on-the-way.js` | Form → "Add places myself"; "+ Add" in a walk | around the walk, else in the destination | no | It looked in the whole world and took the first answer without a word. Now it looks in the town; without a walk and a town it looks in one country, which is that of the phone until another is chosen in the form (`land` in `lw-new-walk`). "Use my location" there fills in the country where the phone is; it does so by itself only when the phone was allowed to tell before; more than one answer, or one from elsewhere, is shown with town, country and distance to choose from |
| Guides, series, lists | `openPage({what:'area'})`, `lwGuideArea` | Town → "Guides and tours" | `where` or the rough point | yes | Tours were not on this page; now they are |
| Stories and audio | page of a story, `lwStories` | Town → "Stories"; the page of a place | the places that guides recommend there | by place only | New: a list for the town, made of the same rows. The rules of who may read or hear are those of the database, as before |
| Tickets and savings | `openTickets()` | Town → "Tickets and savings" | the walk in this town | by walk only | See the gaps |
| My walks, saved walks | `screen-library`, `cloud.js` | "Continue" and "All my walks" on the first screen; "Your walks here" in a town | `city` of the walk | no | The list can now be asked from outside: `lwWalkList()` |
| The plan and the map of a walk | `screen-route` with a walk, `run.js` | Opening a walk | the walk | – | Unchanged |
| Trips with friends | `screen-library` | A trip that is not over is in "Continue" and gives its town | `city` of the trip | no | Unchanged |
| Family, ideas | `screen-family`, `screen-ideas` | Menu | – | no | Unchanged |
| Links: a walk, a trip, an invitation, a guide | `#walk=`, `#trip=`, `#invite=`, `#guide=` | They open their page, not the first screen | – | – | Unchanged; tested |

The switches count as before: without `guide_discovery` a town has no guides, stories and tours, without `audio` nothing to hear, without `ai_planner` the form has no plan by AI. The first screen says nothing about them.

## What opens first

- An open walk: the plan, as before.
- A link, or a phone set to the simple view: its own page.
- A form that waits for an answer of ChatGPT, or walks to choose from: the form.
- Everything else: the first screen. Walks and trips that are not over stand above the three ways.

## Ready walks and the website

London and Prague have ready walks (`routes/`) on the page of the town. A link from the public website can name the town or the walk: [WEBSITE.md](WEBSITE.md#from-the-site-into-the-app).

## Where the phone is

- Nothing is asked at the start. The question of the phone comes after "Use my location" or "Check with my location", and what it is for is said before.
- If the phone was allowed to tell earlier, the app looks once when it opens, and only when a destination is known. Within 25 km it asks "Are you in Prague?". Only a yes changes something.
- The place stays in the memory of the page. It goes to the map services rounded to two decimals, about a kilometre. "Make a walk from here" keeps it in the form with three decimals, about a hundred metres, as "Near me" always did.
- Refused, not found, too slow, nothing nearby, no answer from the map: each has its own words and a way on, always with the search for a town.
- There is no tracking in the background.

## Where the places come from

`photon.komoot.io` finds towns, `nominatim.openstreetmap.org` finds places and is the second source for towns. Both are free and were used before. Nominatim allows one question a second, so questions wait in line and each is asked once. In a town the best known places come first, near the phone the nearest. Places without a name are left out. The map gives 50 answers at most, in no order, so a town is asked from its middle outwards until there are eight well-known places.

## Gaps

1. **Tickets and savings need a walk.** Prices are worked out for the stops of a walk. In a town without one the page says so and offers to make it. The smallest change: ask the ticket task for the best known places of the town. It costs AI questions, so it is a product decision.
2. **The map services are shared and free.** They may be slow or refuse at many users, and what is in them differs: a small town may have three places. Before a public launch: a paid source or a copy of our own.
3. **"Food" has no ratings.** They come from Google, only for people with an account, inside a walk.
4. **Stories of a town** are those at places that guides recommend. A story at another place is found on the page of the place.
5. **The town of the chosen destination stays on this phone.** It does not travel with the account; saved walks and trips do, and they give their towns on another phone.
6. **Not checked on a real iPhone.** Checked in Chromium in the sizes 320 to 430.
