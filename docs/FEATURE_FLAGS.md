# Switches for functions

One product, one code, one repository. The live app, the test app and the website are built from `develop` here; `any-walks` and `any-walks-trial` only receive what was built. The only thing that may differ is the database. What is not for everybody yet stands behind a switch, not in another version of the app: no part of the app asks which copy it is (`tests/one-code.mjs`). [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md) is the decision, this page says how it is built. In both projects since 1 January 2027.

## Where they are

Supabase → **Table Editor → `app_settings`**. Each row is a key and a value; `about` says what it is for. A change counts at once, without a new version.

| Key | What it opens | When off |
|---|---|---|
| `ai_planner` | Everything that asks our server for an AI answer: plan, change in words, ideas, hours, prices, guides of places, trip plan. Passes for guests | No button that asks. The server refuses with the code `off`, before anything is counted or paid. Walks made by hand, saved and shared ones work as always |
| `legacy_manual_ai` | The old way: copy the question into ChatGPT, paste the answer | No field of it can be seen. The way through the server is not touched |
| `guide_discovery` | Profiles, towns, tours, series, stories, recommendations of guides | The server answers with nothing. A tour cannot be used in a plan either |
| `audio` | Sound at places and in the work of guides | Nothing to hear is named, and no file is handed out, also not by its name |
| `creator_earnings` | The demo of earnings. Always **DEMO, SIMULATED, NOT PAYABLE** | No link, no numbers |
| `counting` | Counting visits and experiments: [COUNTING.md](COUNTING.md) | Nobody is asked, nothing is taken |
| `places_search` | Places on the way, from Google. It costs money | The button is gone, and `nearby-places` refuses before Google is asked |
| `together` | Inviting into a family, trips with friends | Neither can be seen, and the database takes no new ones. What is there stays |
| `child_links` | Links for children without an account: [CHILD_LINKS.md](CHILD_LINKS.md). Counts for the grown-up who made the link | No link opens and none can be made. Children who are there can still be removed |
| `name_sign_in` | Signing in with a made-up name and a password | Only Google |
| `example_days` | Example days with made-up prices | They are not offered |

`creator_earnings`, `name_sign_in` and `example_days` need functions that only the test project has (`supabase/trial/`). **In the live project they do nothing, whatever their value.**

## The value: who gets it

| Value | Means |
|---|---|
| empty | off |
| `everyone` | everybody, also guests. To hear sound needs an account in any case |
| `testers` | the accounts in the table `app_testers` and the addresses in `list.testers` |
| a name, for example `friends` | the addresses in the row `list.friends` |
| `anna@example.com` | this person |

Several together, with commas: `testers, friends, anna@example.com`. Big and small letters are the same. Only an address that was confirmed counts. A guest is on no list.

`legacy_manual_ai` is the exception: only the word `admins` counts, which is the closed table `app_admins` with numbers of accounts ([Q9](QUESTIONS.md)). An address alone never makes an admin. `legacy_manual_ai.on` = `yes`: the old way is on from the start for who may see it; each person can turn it for their own phone.

## Where: countries and regions

A second row with `.countries` at the end: `ai_planner.countries` = `GB, CZ`. Without it the switch counts everywhere.

- Two letters are a country. A longer word is a region, a row with a list of countries: `region.eu` is there. `region.uk_and_prague` = `GB, CZ` would be another.
- **The country is where the phone is connected, not where the person lives.** A VPN or roaming changes it. It is no protection for something secret; for that use a list of people.
- Smaller than a country is not possible: the network does not tell it.
- When the country is not known, a switch with countries is closed.

## Who may change them

Only who has the Supabase project. No screen, no function and no account of the app can read or change `app_settings`; the page learns only what is on for the person who asks. **In the live project each change is a production change and needs the owner's yes.**

A phone learns a change within an hour ([the card](#the-card-on-the-phone)); a button that is pressed before that gets a plain refusal. Limits of AI and the order of the models are not switches; they stay in `planner_settings` ([AI_TASKS.md](AI_TASKS.md)).

## Values

| Key | Test project | Live project, since 1 January 2027 |
|---|---|---|
| `ai_planner` | `testers` | `testers` |
| `legacy_manual_ai` | `admins` | `admins`, and on from the start for them, because the planner there is in practice mode |
| `guide_discovery` | `testers` | `testers` |
| `audio`, `creator_earnings` | `testers` | off |
| `counting` | `everyone` | off |
| `places_search`, `together` | off | `everyone`, as people have it now |
| `child_links` | `everyone` | `everyone`, since 1 January 2027: the owner, “for everybody” |
| `name_sign_in`, `example_days` | `everyone` | off, and can do nothing |

**Who is neither tester nor admin makes no plan by AI in the live app** and reads the sentence of Q8 D. Walks by hand work for everybody.

## How it is built

- [`20270111100000_settings.sql`](../supabase/migrations/20270111100000_settings.sql): the table, `feature_on(person, name)` as the one question, `app_flags()` for the page. It took the values over from `planner_settings`.
- [`20270107100000_feature_flags.sql`](../supabase/migrations/20270107100000_feature_flags.sql): the doors before the functions of the planner, the guides and the sound. When it is run once more, the files of 2027-01-11, 12 and 13 have to follow, or everything is closed.
- [`20270112100000_place_ticket.sql`](../supabase/migrations/20270112100000_place_ticket.sql): the network tells the country to the database and not to our functions. So the database gives the phone a signed ticket for twelve hours, the phone shows it to the function (`x-place`), and the database checks its own signature. A ticket that was changed, made up or is old is worth nothing. Somebody can give theirs to another person, as with a VPN. The key for signing is made in the database (`app_secret`) and nobody can read it from outside.
- Page: `featureOn(name)` and `switchedOff(name)` in `assets/js/services/ask-ai.js`. They only hide. What a phone remembers or forges opens nothing. `switchedOff` is for what people had before there were switches: it stays until the server says no.
- A phone that has never heard of the switches and cannot reach the server says “Planning by AI cannot be reached right now” and lets people add places by hand.
- **A page of version 128 needs the migrations first.**
- `AI_PROVIDER` is another thing: it decides whether a real model or the stand-in answers. A switch never turns to a live model. [AI_TESTING.md](AI_TESTING.md)
- Way back: `rollback/20270112_place_ticket.sql`, `20270111_settings.sql`, `20270107_feature_flags.sql`, in this order, before the ways back of audio, guests, tasks and guides.

No key of a service is in a switch or in the page. Those are in Edge Functions → Secrets, where only our functions see them; a switch there would not reach the database, and its value could not be looked at again.

## The card on the phone

So that nobody goes to the database for each switch (asked for by the owner on 31 December 2026, approved the same day). `app_flags()` gives one card: yes or no for each switch, counting included, and the country ticket ([`20270113100000_switch_card.sql`](../supabase/migrations/20270113100000_switch_card.sql)). The phone keeps it in `lw-flags` with whose it is and since when, and it is good for an hour. The app and the site stand on one address, so the site reads the same card for the question about counting; it writes none.

| When | What happens |
|---|---|
| The card is fresh | No request, also at a new start |
| It is older than an hour | The screen comes from the old card at once, a new one is fetched behind it |
| Somebody signs in or out | A new card at once; the one of another person is never used |
| A function of ours refuses because of a switch | A new card at once |
| The clock of the phone was set back | A new card |
| No connection | The old card stays |

- **The card only decides what is shown.** Who may really do something is still asked in the database, inside the call that goes there anyway to count the limits. So a forged card opens nothing, and a switch that is turned off stops costs at once, not after an hour.
- `legacy_manual_ai` is not in the card: nothing asks the server after it, so it is never read from the memory of a phone. Who may see it asks at every start. **An admin who was just added sees it after an hour at most.**
- **A switch that was changed is seen on open phones within the hour.** Sooner on one's own phone: sign out and in.
- No list, no address of another person and no reason is in the card: only yes or no.

**Looked at and left out:**

| Way | Why not |
|---|---|
| A file with all settings beside the page | Everybody could read the lists with e-mail addresses |
| Functions trust a signed card and do not ask the database | Turning off would take up to an hour, and `ai-task`, `plan-trip` and `nearby-places` go to the database anyway |
| A separate cache (Redis or the like) | Another service to pay and to look after, to save half a millisecond |

## A new function

1. A row in `app_settings`, off, and a line here.
2. The check in the function of the database that gives the thing out, not only in the page.
3. The name in `app_flags()`, `featureOn()` in the page.
4. A line in `tests/flags.mjs` and in `tests/flags-page.mjs`: off, testers, everyone.

When a function is there for everybody and stays, its switch goes.

## Tests

`settings.mjs`: words, lists, addresses, countries, regions, the ticket, who can read the table. `flags.mjs`: nothing set, each switch alone and each one missing, for a tester, another account and a guest; nonsense; going round the doors; both functions of the server with keys in place; back and forth. `flags-page.mjs`: the same on the page, the old way in both states, a forged phone. `one-code.mjs`: the live and the test page are the same files but for their settings, and neither knows the other project.

## Known limits

- With the old way in use the form does not offer tours and guides of a town: a tour needs the planner. Recommendations near the way and stories at places are there.
- `plan-trip`, the first planner, is still deployed in the test project for example days. It has the same door.
