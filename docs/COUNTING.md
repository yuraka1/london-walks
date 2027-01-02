# Counting visits, and experiments

The owner asked on 31 December 2026: how many come, how far they get, where they leave, by pages, taps and transitions; in our own database, with a question to the visitor, and so that another service can take its place later. Then: get A/B tests ready.

**Where it runs:** the test project, the test page of the app and the hidden site. The live app has `count:null` and the live database does not have the tables.

## What is counted

| Kind | What | Example |
|---|---|---|
| `step` | How far somebody gets | `site`, `app`, `plan` (a walk with two places or more), `account`, `start`, `done`, `stopped` |
| `page` | A page of the site or a screen of the app, and the one before | `app/plan` after `app/home` |
| `click` | A button or link, by its name in the code or where it leads | `main:open-app/prague` |
| `source` | The site they came from, or `utm_source` of the link | `google.com` |
| `town` | A town found on the map, only after a Yes | `Prague` |
| `try` | Which way of an experiment somebody saw, only after a Yes | `home-lead-3:b` |

Never: names, mail, account, address on the internet, position, places of a walk, anything somebody wrote. The simple view for children is not counted at all.

## The question

| Answer | What happens |
|---|---|
| None yet | One is added to totals of the day. No number, nothing kept on the phone |
| Yes | A random number for 180 days, shared by the site and the app. The way of that number is kept for 90 days, totals stay |
| No | Nothing is sent any more. What was kept under the number is deleted |

A browser with Global Privacy Control is taken as a No and not asked. Yes and No look the same. The site asks on every page until there is an answer, the app only on its first screen. To change the answer: “What we count” in the foot of the site and in the menu of the app. So the owner's own phone is left out by answering No.

**Open before any public launch:** nobody with legal knowledge has checked this. The new British exception for statistics was read only in second-hand sources, and visitors from the EU may need the stricter rule: nothing at all before a Yes. That is one line in `note()` of `count.js`. The privacy notice must also name the counting. Until there is one, the [Privacy & Data Guide](../site/pages.mjs) on the site says what is counted; the box links to it. **Who changes what is counted changes the guide too**: `tests/site.mjs` compares them.

## Reading it

The part “Numbers” of [`admin.html`](ADMIN_PAGE.md) beside the app, in the menu under “Admin” for accounts in `app_admins`. The old address `numbers.html` leads there. Anybody else gets no numbers: `count_report` on the server checks it.

The bars are people with a Yes, because only their steps can be put together. “All visits” has the others too. So the two do not match, and should not. The same person on a second phone, or in the browser and from the home screen of an iPhone, is two.

## How it is built

- `assets/js/services/count.js`: the only file that sends anything, the same for the app and the site. `WAYS` at the top holds the services.
- `assets/js/features/steps.js`: what the app reports. It looks at what is on the screen; the code of the walk knows nothing about counting.
- `supabase/migrations/20270109100000_counting.sql`: `count_note` and `count_forget` for everybody, `count_report` for admins. Two closed tables. `count_report` also has a list `tries`; the page does not use it.
- `scripts/build_site.mjs … --count=trial`: puts it into the site. Without the option the site has no scripts.

**Another service:** one more entry in `WAYS` with `send(items, visitor)`, `forget(visitor)` and `tries()`, and its name in `LW_CONFIG.count.way`. Nothing else changes, but `numbers.html` reads only our own database.

**On and off:** the row `counting` in `app_settings`, `everyone` or empty; `counting.countries` for some countries only ([FEATURE_FLAGS.md](FEATURE_FLAGS.md)). Where it is off nobody is asked and the server takes nothing.

**Against floods:** anybody can send numbers to an open door, as with every such service. There are limits a call (50), a phone a day (500) and a day in all (50 000), and only known kinds and plain names are taken. Somebody who wants to spoil the numbers still can.

## Experiments (A/B)

One thing in two ways, half of the people see each, and the numbers say which brings them further.

- **None is running.** What to try is a product decision: [Q12](QUESTIONS.md#q12-which-experiment-first).
- Only people with a Yes take part. All others see way `a`, how it is now.
- Which way somebody gets follows from their random number: it stays the same, on the site and in the app, and different experiments do not go together.
- The other text is seen from the next page on, so nothing changes before one's eyes.
- Only what happens after they saw it counts. Who has seen both ways is left out.

**The owner runs them** on the part “Experiments” of `admin.html`: choose the place, write the other text, choose what it should bring people to do and how big a difference should be noticed, Start. One at a time at each place. “Look at the other one” shows it without counting. “End it” gives everybody the text of the page again and keeps the result. After eight weeks the page says to end it. One that is forgotten ends after 80 days, because single visits are deleted after 90. A text that won is then written into the pages by hand; the page does not change the site for good.

**The places** are in `LW_PLACES` at the top of `count.js`: headline, words and button of the first page of the site, headline and words of the first screen of the app. Another place for a text: an entry there, and on the site `data-try="…"` or in the app `lwCounting.words('…','the text')`. Something other than a text: build it in the code behind `if(lwCounting.way('…')==='b')`, with `other:'what is different'` in its entry; it is started and ended on the same page.

What runs is in the closed table `count_tries` (`20270110100000_experiments.sql`). Everybody can ask what runs (`count_tries`), only accounts in `app_admins` can start, end and read results. A text is shown as a text, never as code of a page.

The page says only “Too early to say” until each way has its number of people. After it: “does better” when chance alone would give such a difference in less than 1 of 20 cases, otherwise “No clear difference”. Decide once, when the number is reached: who looks every day and stops at the first good moment fools themselves.

How many are needed for each way, for a fair chance (80%) to see the difference:

| Now | To notice | People for each way |
|---|---|---|
| 20% | 30% | about 300 |
| 10% | 15% | about 700 |
| 30% | 35% | about 1 400 |

So with a few dozen testers an experiment cannot say anything. Until then the pages, taps and talking to people say more.

## Rules for experiments

Decided in [Q12](QUESTIONS.md#q12-which-experiment-first). Nothing runs, and nothing starts before the public launch, the legal review and the owner's yes.

- **First:** only the line under the headline of the first page of the site. What decides is who opens the app. Whether those people then choose a destination is looked at too, but does not decide.
- **End:** when each way has the number of people written down at the start, or after eight weeks, whichever is first. Not enough people or no clear difference: what is there stays, and the result is written down as inconclusive. The page says so after eight weeks. The 80 days are only a safety net for the data.
- **Never:** prices, discounts, credits, payments and refunds; the income of creators and who can take part; safety, privacy, consent and permissions; who may use what, and the security of accounts; words about what is live, tested, guaranteed or available; the question about counting, in its words, look or choice; the simple view for children. An experiment may not make the app harder to use for a group of people or hide a limit that matters.

Tests: `tests/count.mjs` (the server), `tests/count-page.mjs` (the pages, both answers, experiments, the numbers), `tests/site.mjs`, `tests/access.mjs`.
