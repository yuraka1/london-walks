# Gaps, architecture, and what comes next

Updated 31 December 2026 for guide discovery and the demo of earnings, after places, stories and tours of guides, exclusive content, plans that know how long things take, and no live AI in tests. State of the branch `develop`. **Nothing of it is in the live app or the live database.**

## 1. Gap analysis

**Done** means it works through the whole app in the test project and tests show it. Sorted by what it means for the first usable version.

### The journey of the first version

| # | Step | Before this work | Now | Missing |
|---|---|---|---|---|
| 1 | Smart Form | Made a question to copy into ChatGPT | Done: sends fields; guests too | A finish point different from the start |
| 2 | Plan made in the app | Not there | Done in practice mode | Real use needs `AI_PROVIDER=live`: owner's yes. Quality over many towns not measured |
| 3 | Plan, map, times | There, for pasted plans | Done | Ways are estimates until the walking line has come |
| 4 | Change in words | Not there | Done, with undo | – |
| 5 | Budget and tickets | Pasted by hand | Done: looked up by the server, counted in code, with source and date | Free levels of the providers are too small for many people |
| 6 | Save, open, edit | There, only signed in | Done, keeps form, group, budget and tour | – |
| 7 | Guests and accounts | Sign-in first | Done | How much is free for a guest: product decision |
| 8 | Phones | Chrome sizes | Done for 320 to 430 wide | **Not tried on a real iPhone** |
| 9 | The end, and once more | The list offered "Go" for a walk that was done | Done: an end, a line on the day, "Walk it again" as a walk of its own | – |

### New requirements of 31 December

| Requirement | State | Shown by |
|---|---|---|
| Stand-in by default, no live AI in tests | Done | `ai-guard.mjs`, [AI_TESTING.md](AI_TESTING.md) |
| CI fails on an attempt | Done | the same; `check_project.py`; workflow |
| Scenarios: plan, change, failure, no answer, broken answer, tours, time | Done, 15 kinds of trouble by name | `ai-task.mjs`, `tours-ai.mjs` |
| Place, GuideContent, Tour | Done | `tours.mjs`, `access.mjs` |
| Public, exclusive, premium | Done as access; premium cannot be got | `tours.mjs`, `tours-page.mjs` |
| Visit and content as separate numbers, nothing counted twice | Done | `tours.mjs` |
| Needed and optional parts, order kept | Done, also through changes and best order | `tours-ai.mjs`, `tours-page.mjs` |
| Ways, content, visits, opening hours, free time in the plan | Done for tours. Without a tour: hours only when they are known or looked up | the same |
| Say why something is left out | Done | the same |
| Guides put content in by themselves | **Gap**, on purpose: needs product decisions | – |
| Selling premium content | **Gap**, on purpose: no payment is approved | – |

### Guides and their earnings

[GUIDE_DISCOVERY.md](GUIDE_DISCOVERY.md), [CREATOR_EARNINGS.md](CREATOR_EARNINGS.md)

| Requirement | Before | Now | Missing |
|---|---|---|---|
| Profile of a guide | Only a name | **Done** | Photo, follow, verified |
| Recommendations, several guides at one place | Not there | **Done** | – |
| Collections and series | Only tours | **Done** | Progress is kept on one phone only |
| Recommended place into a plan | Not there | **Done**, nothing of the plan is moved | – |
| Guide and AI kept apart | A tour was named | **Done** for each stop | – |
| Several authors of one work | One for each story | **Done**, each is named | – |
| Ratings | Not there | Proposal only | Decision Q7 |
| Agreements, versions, shares | Not there | **Demo**, only in the trial | Rates: decision; contract: lawyer |
| Events, refunds, doubles, suspicion | Not there | **Demo**, only in the trial | Real sales |
| Page of earnings | Not there | **Demo**, says so on every screen | – |
| Payout | Not there | Designed | Everything of [section 6](CREATOR_EARNINGS.md#6-before-any-real-money) |
| Guides write themselves | Not there | – | Q6 C |

### Around it

| Gap | Risk | Priority |
|---|---|---|
| No Privacy Notice for the app; wishes go to AI providers | Legal, before the main app goes live | High |
| Security changes R1 not live | One person can use up the place search of all | High, ready |
| No check of the published text and sound of guides | Wrong or copied content | Before the first real guide |
| Real iPhone: sound with a locked screen, install, offline | Unknown | High |
| `cloud.js` is one large piece | Slower changes | Low |
| Invitations | Step 2 waits for a review. The [screens](INVITE_SCREENS.md) of step 3 are built | Medium |

## 2. Architecture assessment

```
phone                      Supabase                                   outside
Smart Form, map, list  ->  ai-task  -> checks, limits, idempotency
stories, tours             |            stand-in (default)
                           |            Groq -> OpenRouter             only with AI_PROVIDER=live
                           |-> tour-time: ways, visits, content, doors, end of the day
                           '-> database: walks, runs, guide_* (closed tables, functions only)
```

| Decision | Why | Judgement |
|---|---|---|
| The page has no build and no framework | Works, is fast, everybody can read it | Keep |
| One function for all AI questions | One place for keys, limits and checks | Keep. `plan-trip` can go when the trial no longer needs example days |
| Facts from code and database, choice from the model | A model is wrong about times and prices | Keep |
| Tours are fitted by code, not by a model | Order and reasons must be sure and repeatable | Keep |
| Places of guides apart from the common places | An exclusive place must not leak through the common list | Keep; `osm` joins them where it is allowed |
| Content without words in the plan | A saved or shared plan cannot give exclusive text away | Keep |
| Access as lines with a time, for a person or a family | A purchase later only writes such a line | Fits premium later, no table has to change |
| Walking time as straight line and a bit more, on the server | No key, no cost | Enough for now; one function `way` to replace |
| Profile, series and lists as more columns and kinds of what is there | One creator, one tour, one place; no copies that drift apart | Keep |
| Demo of earnings outside the migrations | It cannot go live with a release | Keep until there is a contract |
| Settings and [switches](FEATURE_FLAGS.md) in one row of the database, checked by the functions themselves | No new version needed, and a page cannot open anything | Keep; only the owner can change it |

**Weak points.** The free levels of the providers let through only a few price searches a minute. Prices are searched on the web, so they can be missing. Opening hours of guides' places are typed by hand. The sizes of the stand-in's plans say nothing about the quality of real ones: that needs one approved live run.

## 3. Roadmap

| Step | What | State | Needs |
|---|---|---|---|
| A | First complete version in the test project: the eight steps above, tours, practice mode | **Built and tested** | Review |
| A2 | One branch, five switches | **Done**, branch `develop` | [Q8](QUESTIONS.md#q8-one-branch-and-switches): who gets what in the first release |
| B | Trial page with its own address, iPhone check | Built, not published | Empty public repository `any-walks-trial` |
| C | One live AI run in the test project: five towns, quality, cost | Prepared | Owner's yes, some credit |
| D | R1, security of the live project | Ready | Owner's yes, step by step: [RUNBOOK.md](RUNBOOK.md) |
| E | Privacy Notice of the app | Not started | Owner: who is responsible, wording |
| F | Main app live, unfinished functions switched off: migrations, `ai-task`, secrets, page | Steps written in [RUNBOOK.md](RUNBOOK.md#main-app-with-ai-on-the-server) | B, C, D, E and a yes for each step |
| G | First real guide: content put in by hand by us | Data model ready | Creator terms, one guide, answers to [Q6](QUESTIONS.md#q6-places-stories-and-tours-of-guides) |
| H | Screens for guides, checking before publishing | Not started | Q6 |
| H2 | Guide discovery | **Built and tested in the trial** | Goes live with F |
| H3 | Demo of earnings | **Built and tested in the trial, never goes live** | Answers to [Q7](QUESTIONS.md#q7-guides-money-and-trust) |
| I | Premium: credits, payment, real income of guides | Not started, not approved | [Q3](QUESTIONS.md#q3-family-audio-and-credits), Q7, [order E2 to E6](CREATOR_EARNINGS.md#7-order-of-work) |

The page for creators goes its own way and waits for the [readiness checks](CREATOR_DEPLOYMENT.md).
