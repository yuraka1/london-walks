# Tests

They open `index.html` in Chrome at phone size and use it like a person: tap, type, paste, go offline.
The database is a local copy built from `supabase/`, with the same access rules. The real site, the real database
and other services are never touched, and all people and routes in the tests are invented.

```
cd tests
npm install
node all.mjs          # everything, 10 to 15 minutes
node all.mjs 28 44    # only these
```

Chrome is taken from `/usr/bin/google-chrome`; set `CHROME` for another place. Details and pictures go to `tests/out`.
GitHub runs all of them after every push (`.github/workflows/tests.yml`).
The number of the version stands in four places, see `docs/FRONTEND.md`; `scripts/check_project.py` compares them.

| Files | What they cover |
| --- | --- |
| t3, t14, t16 | places nearby, food on the way |
| t4, t17, t18 | saving, opening and choosing walks |
| t5, t6, t19, t36, t45 | route line, map apps, transport, walking times, steps for ChatGPT |
| t9, t22 | offline copy and new versions |
| t10 – t13, t21, t29, t33, t47 | the walk itself: marks, set times, being late, rain, the walk card |
| t15, t30 – t32 | several days, where each day starts and ends |
| t20, t23, t25, t34 | family, the children's screen, ideas |
| t24 | a new route from ChatGPT |
| t26 | sharing a walk by a link |
| t27, t35, t37 – t41, `push.mjs` | trips with friends, votes, splitting up, "Meet here", messages |
| `push-auth.mjs` | who may ask the message function for what: people, the clock with its secret, strangers |
| `access.mjs` | who may read and change what: rights on tables and functions, a stranger, a member, a friend in the trip, links |
| `invites.mjs` | invitations to a trip: captains and who follows, who may invite, one use, requests and the no, taken back and hidden, a deleted account, days and zones, old pages, going back with trips under way |
| `live-order.mjs` | the invitations on a database that has everything else already, as the live one: there, back and there again, each as one transaction |
| `account-delete.mjs` | what deleting an account does today; every link from a table to an account. The ground of [design R](../docs/DESIGN_ACCOUNT_HANDOVER.md) |
| `invites-page.mjs` | the same in the app: where the trip goes, several links at once, what a link shows before and after signing in, yes and no, turned off, ended, who may invite |
| `journeys.mjs` | six whole ways: a family plans a day, the day itself and once more, a child comes along, a walk is shared, an invitation, what goes wrong. [JOURNEYS.md](../docs/JOURNEYS.md) |
| `race.mjs` | several people at the same moment. Starts a real PostgreSQL for itself; without one on the computer it is skipped, on GitHub it fails |
| `rollback.mjs`, `t…js back` | the whole way back: the database against the one of before, piece by piece, and the page of before on it. By hand: `LW_DB=back node t27.js` |
| `nearby.mjs` | the search function: who may search, broken requests, limits, trouble at Google |
| `plan-trip.mjs` | the planner on the server: the form, the model's answer, sums, limits, repeats, trouble |
| `audio.mjs` | creators, terms, fragments and versions: who may read what, that published things stay, withdrawing, the rule for files with a stand-in for the storage, the way back |
| `tours.mjs`, `tours-ai.mjs`, `tours-page.mjs` | tours and stories of guides: rules and access, the whole server, the app |
| `guides.mjs`, `guides-page.mjs` | profiles, recommendations, several guides at one place, series and lists; putting a recommended place into a plan; nothing closed or unpublished is seen |
| `earnings.mjs`, `earnings-page.mjs` | the demo of earnings, only in the trial: what counts and what not, shares, versions, refunds, doubles, checks, months; that it cannot be money; the page |
| `flags.mjs`, `flags-page.mjs` | the five switches: off until set, testers, everyone, each one alone; refused by the server, gone from the page; the old way with ChatGPT in both states |
| `one-code.mjs` | the live page and the page of the test project are the same files but for their settings, and neither knows the other project |
| t28, t44, t46, t48 | the museum guide, for the family and for all crews of a trip |
| t49 | the weather of the day, kinds of places |
| t50 | the walk screen: the sign, at the place, plans changed |
| t51 | the map and its spare one, what is kept of a place found through Google |
| t52 | before the walk: when to leave, checks, what to take, the reminder; the whole map by a swipe |
| t53 | a new walk: where, when, how long, what you like |
| t83 | the account menu inside its card |
| t84 | meals where there is time, the order of found places, panels in two levels |
| t85 | the start: first time, with walks kept, without one of the files, with something damaged on the phone |
| t86 | the page for creators: texts, links, screens, form only with a Privacy Notice, headings, titles for search and shared links, and that search engines get it complete or not at all |
| t87 | audio of a place: the list, choosing, the player, two phones that do not know of each other, a database without audio |
| t88 | the sound test for an iPhone (`audio-test/`), as far as Chrome can show it |
| t42, t43 | the day of the walk, times on the way, what may be closed |

`shots.js` is not a test of its own: it takes pictures of nine screens and compares two sets of them, for changes that should not be seen (see `docs/FRONTEND.md`).
