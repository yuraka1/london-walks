# The public website and the way into the app

Pages that explain Any Walks and can be found by a search engine, and the links from them into the app. Built and tested in `develop`. **Not published.** Nothing here changes a host, a domain, Google or Supabase.

## Two surfaces

| | Website | App |
|---|---|---|
| For | People who are looking for a city, a walk or an answer | People who plan and walk |
| Made of | Plain pages without scripts, cookies or requests to others; with `--count` one script that [counts visits](COUNTING.md) | The app as it is |
| Source | `site/`, `routes/`, `scripts/build_site.mjs` | `index.html`, `assets/`, `routes/` |
| Address | A folder or host of its own | Stays where it is |

The app does not move. Its address is tied to the installed icon (`start_url: "./"`), the service worker, notifications, Google sign-in and the links that people have shared (`#walk=`, `#trip=`, `#invite=`, `#guide=`). Putting the website in its place would break them.

## Addresses

Decided for the start: `https://yuraka1.github.io/any-walks/` for the site, `https://yuraka1.github.io/london-walks/` for the app. With a domain of its own later: the site at its root, the app at `app.` in front of it. The site only needs to be built again with other addresses. Moving the app is a project of its own, because of the ties above.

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
node scripts/build_site.mjs <folder> --site=https://…/ --app=https://…/ [--search=shown] [--creators=here] [--count=trial]
```

Without `--search=shown` every page says `noindex`, and there is no sitemap and no `robots.txt`. The folder of the app is refused.

## A new city

1. An entry in `site/cities.mjs`: what the city is like, places with their official pages, tickets, children, getting around.
2. Its walks in `routes/`, with points checked on the map.
3. The same id in `TOWN_LINKS`. `tests/site.mjs` fails when the three do not match.

How the words sound, since 1 January 2027: short sentences a child understands, one idea in each, something that really happens on a trip before what the app does. No filler to make a page longer: 240 words are enough when the question is answered (`tests/site.mjs`). “Make every trip count.” is the line in the foot, not the headline. The day in bars on the first page is counted from the ready walk, so it always shows what the app opens. Why the site says what it says: `docs/` on the branch `website-messaging` of `yuraka1/any-walks`.

Rules for the words: no prices and no opening hours, no ratings or numbers of users, no guide or partner that does not exist, nothing promised that is behind a switch. A city without something of its own to say gets no page.

## Order of release

Decided in [Q10](QUESTIONS.md#q10-the-public-website-what-to-say-and-where-to-put-it). Each step with a yes needs the owner's own word.

| | Step | State |
|---|---|---|
| 1 | The owner makes the public repository `yuraka1/any-walks` and switches on Pages (`main`, root) | done on 31 December 2026 |
| 2 | Review build, one week: hidden from search engines, its buttons lead to the **test page** of the app, the address goes to a few people | yes of the owner on 31 December 2026, with the page for creators and a page about the app itself. Open since 31 December 2026, the week ends on 7 January 2027. Remarks: [Q11](QUESTIONS.md#q11-remarks-on-the-hidden-site) |
| 3 | What the week shows is corrected | |
| 4 | Version 128 goes live and is checked: a walk without an account, and the way from a page of a city into the app | live since 1 January 2027: [RELEASE_128.md](RELEASE_128.md). An iPhone has not been tried yet |
| 5 | The same pages built with the address of the live app, still hidden. `LW_CONFIG.site` is set in the app | waits for a yes |
| 6 | Search engines: `--search=shown`, then Google Search Console and the sitemap by hand | waits for a yes of its own |

- The review build, made from `develop`: `node scripts/build_site.mjs <folder> --site=https://yuraka1.github.io/any-walks/ --app=https://yuraka1.github.io/any-walks-trial/ --creators=here --count=trial`
- **The app itself** has the page `the-app/`: what it does, three pictures, how to put it on the home screen, what works offline, what happens with data. The pictures are in `site/shots/`; they show the real app and are made again when its look changes.
- **The page for creators** (`--creators=here`) is a part of the site since the owner asked for it on 31 December 2026: the same bar, menu and foot (`site/frame.css`, `around` in `site/layout.mjs`) and “For creators” in the menu. No advertisement for it on the first page while applications are closed (Q11). Its own words and pictures come unchanged from `creators/index.html`: applications closed, no address of the form, no Privacy Notice (still a draft), always `noindex`. `tests/site.mjs` checks this. The one that may take applications is made only by `scripts/release_creators.mjs`: [CREATOR_DEPLOYMENT.md](CREATOR_DEPLOYMENT.md).
- **Hidden is not secret.** Pages of GitHub can be opened by everybody who knows the address. `noindex` only keeps them out of search results.
- On `github.io` a `robots.txt` in a folder is not read; only the one at the root of a host is. So `noindex` on every page is what counts, and a hidden build has no sitemap at all.
- Look at the facts again before step 5: `Diana Memorial Playground`, the passes of Prague, travel for children. They were checked on 31 December 2026.
- **The draft of the Privacy Notice** (`privacy-notice/`, words in `site/privacy.mjs`) is open on the hidden site since 1 January 2027, on the word of the owner: “with a mark that it is not official and not final yet”. The mark stands at the top, in the title and in the description; what is not decided is marked in the text. It is linked from every foot and from the Privacy & Data Guide. It is **not an approved notice**: the legal review, the name of the person responsible (not in this public repository without a word of the owner) and the open points come first. A site built with `--search=shown` leaves it out, so the approved one has to take its place before that step. `tests/site.mjs` checks all of this.

**Where the source is.** It stays in this repository; `any-walks` gets the built pages, as `any-walks-trial` does. The walks and the towns are shared with the app, and a test fails when a page and the app no longer fit. In two repositories nothing would notice that.

## Known gaps

- There are no photographs. The maps on the pages are drawn from the points of the walks.
- English only.
- Straight lines between stops give the "roughly … km". The app counts along the streets.
- A real iPhone and a real search engine have not seen it.

Tests: `tests/site.mjs` (the pages), `tests/site-page.mjs` (in a browser, into the app and back).
