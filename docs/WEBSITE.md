# The public website and the way into the app

Pages that explain Any Walks and can be found by a search engine, and the links from them into the app. Built and tested in `develop`. **Not published.** Nothing here changes a host, a domain, Google or Supabase.

## Two surfaces

| | Website | App |
|---|---|---|
| For | People who are looking for a city, a walk or an answer | People who plan and walk |
| Made of | Plain pages without scripts, cookies or requests to others | The app as it is |
| Source | `site/`, `routes/`, `scripts/build_site.mjs` | `index.html`, `assets/`, `routes/` |
| Address | A folder or host of its own | Stays where it is |

The app does not move. Its address is tied to the installed icon (`start_url: "./"`), the service worker, notifications, Google sign-in and the links that people have shared (`#walk=`, `#trip=`, `#invite=`, `#guide=`). Putting the website in its place would break them.

## Addresses

Recommended first step: `https://yuraka1.github.io/any-walks/` for the site, `https://yuraka1.github.io/london-walks/` for the app. With a domain of its own later: the site at its root, the app at `app.` in front of it. The site only needs to be built again with other addresses. Moving the app is a project of its own, because of the ties above.

| Page | Path | Status |
|---|---|---|
| Home | `/` | built, tested |
| How Any Walks works | `/how-it-works/` | built, tested |
| City walks | `/city-walks/` | built, tested |
| Family city trips | `/family-city-trips/` | built, tested |
| Discover places | `/discover-places/` | built, tested |
| Tickets and attractions | `/tickets-and-attractions/` | built, tested; says that the comparison of prices is being tested |
| Save money | `/save-money/` | built, tested; the same |
| Local guides and stories | `/guides-and-stories/` | built, tested; says that it is being prepared |
| Plan a trip | `/plan-a-trip/` | built, tested |
| Destinations | `/destinations/`, `/destinations/london/`, `/destinations/prague/` | built, tested |

## From the site into the app

| Address | What the app does |
|---|---|
| `?town=prague` | Prague becomes the destination, its page opens |
| `?town=prague&walk=prague-castle-to-old-town` | shows that ready walk; one tap opens it, after asking about a walk that is open |
| `?find=Rome` | searches for the town; the person picks it |

- Only the towns in `TOWN_LINKS` (`assets/js/features/home.js`) and their own walks count. Anything else leads to the first screen, and nothing is chosen.
- The address is cleaned at once. A shared link (`#walk=` and the others) goes first. A child's simple view ignores all of it.
- The destination is the same one that everything else uses ([HOME.md](HOME.md#one-destination)), kept on the phone. It survives a restart and the way to Google and back. Saved and open walks are not touched.
- Back to the site: `LW_CONFIG.site`. Empty now, so the app shows no link. Set it when the site has an address.

## Building it

```
node scripts/build_site.mjs <folder> --site=https://…/ --app=https://…/ [--search=shown] [--creators=https://…/creators/]
```

Without `--search=shown` every page says `noindex`, and there is no sitemap and no `robots.txt`. The folder of the app is refused.

## A new city

1. An entry in `site/cities.mjs`: what the city is like, places with their official pages, tickets, children, getting around.
2. Its walks in `routes/`, with points checked on the map.
3. The same id in `TOWN_LINKS`. `tests/site.mjs` fails when the three do not match.

Rules for the words: no prices and no opening hours, no ratings or numbers of users, no guide or partner that does not exist, nothing promised that is behind a switch. A city without something of its own to say gets no page.

## Before it is published

1. Version 128 of the app has to be out first: the site says that one can plan without an account, and the live version 127 asks for one.
2. The owner says yes to the publication, and to the search engines separately.
3. Create the place for it, build, and set `LW_CONFIG.site` in the app.
4. With search engines on: add the site to Google Search Console and give it the sitemap by hand. On `github.io` a `robots.txt` in a folder is not read; only the one at the root of a host is.
5. Look at the facts again: `Diana Memorial Playground`, the passes of Prague, travel for children. They were checked on 31 December 2026.
6. No privacy page is linked, because none is approved yet. The site itself collects nothing.

## Known gaps

- There are no photographs. The maps on the pages are drawn from the points of the walks.
- English only.
- Straight lines between stops give the "roughly … km". The app counts along the streets.
- A real iPhone and a real search engine have not seen it.

Tests: `tests/site.mjs` (the pages), `tests/site-page.mjs` (in a browser, into the app and back).
