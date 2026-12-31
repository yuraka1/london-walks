# Earnings of guides

Requirements: [GUIDE_REQUIREMENTS.md](GUIDE_REQUIREMENTS.md), parts B to D. State of 31 December 2026.

**No guide can earn, and nobody can be paid.** What exists is a demonstration in the test project: real rules, invented events. Its money has the code `XTS`, which ISO keeps for tests.

| | State |
|---|---|
| **1. Built and tested, only in the trial** | Agreements with versions, events, the book, checks, closed months, the demo page |
| **2. Designed, not built** | Payout, purchase, contracts, link to shops: [sections 5 and 6](#5-payout-designed-not-built) |
| **3. Put off** | Everything that needs a provider, a bank account, a tax number or an identity |
| **4. Open decisions** | [Q7](QUESTIONS.md#q7-guides-money-and-trust) |

## 1. Why it cannot become money by accident

- It is in `supabase/trial/`, not in `supabase/migrations/`. A release takes only migrations. `tests/earnings.mjs` fails when a migration knows more of it than the name of its [switch](FEATURE_FLAGS.md) `creator_earnings`, and that does nothing where the demo is not installed.
- Each agreement, event, entry and month has a column `demo` that can only be true; the source can only be `mock`; the currency only `XTS`.
- There is no table, column or function for a payout, a bank account, a tax number or a document. An event with an unknown field is refused.
- The page `earnings.html` is part of the one app. Without the switch `creator_earnings`, or where the demo is not installed, it shows no numbers.
- "Paid" is always nothing. There is no button to ask for money.

## 2. Model

```
creators, creator_terms, guide_tours, guide_content, guide_recommendations      as they are
        |
demo_agreements   what was agreed about one tour, story or recommendation, version, from, to
  demo_parties    everybody whose work is in it, and when they agreed
  demo_lines      who gets what for what: an amount or a share
demo_events       what happened, as it was told; one key is one event
demo_entries      the book: whole millionths, only added to
demo_checks       who stopped or released something, and why
demo_statements   a closed month and the entries in it
```

A real version would be a migration with the same shape and other limits: real currencies, one book for each currency, and a payout part.

## 3. Rules

**When something is earned**

| Way | Counts | Never counts |
|---|---|---|
| Fee | Work is **accepted** | Handing in, sending back, publishing, accepting twice |
| Listening | A payment of a customer that went through, first time for this person and this story | Free, sample, test, present, promotion, own team, own work, failed payment, second payment for the same |
| Commission | The shop has **confirmed** it, for a known click | A click, a sale that is not confirmed, own link, the same sale twice |

One event earns by one way only. In an agreement with all three ways each is counted alone.

**How much.** Share × (paid − tax). Costs of the payment are taken off only where the line says so. Rounded down for each guide; what is left over stays with Any Walks. No share is built in, and the shares of the demo are invented.

**Several guides.** Each has their own line. There is no equal split when nothing is said: when somebody whose work is in it is missing in the agreement, or has not agreed, the event is **held** and nobody earns. When a tour has an agreement, it counts for its stories, and the agreement of a story alone does not count as well. A story may have its own lines inside the agreement of the tour.

**Versions.** An event is counted by the version of **its own day**, also when it comes late. A new version starts after everything that is already counted. A change of the past is a correction: one more entry, with a reason.

**Taken back.** Refund, chargeback, cancelled sale and reversal by a shop are events that point to the first one. They add entries with a minus and the number of the entry they belong to. Parts add up exactly to the whole. More than was paid is held. When it comes before its sale, it waits. After its month was closed it goes into the next one, and a minus goes on to the month after.

**Twice.** The same event again changes nothing. Another event under the same key is an error. All events go one after another.

**Suspicious.** More than five paid stories by one person in an hour are held for a person to look at. The listener is a made-up name; no device, address or place is kept.

## 4. States and the page

```
event -> refused | held -> released or refused
      -> counted: pending (30 days) -> approved -> in a closed month | payout: not built
                  being checked, whenever somebody has a doubt
```

The page shows: the sums, by way, by work, every row with its reason, what was not counted and why, agreements with their versions, closed months, payouts (none). Who listened is never shown. A guide with an account sees only their own; the made-up guides of the demo are open to everybody who tries the trial.

## 5. Payout: designed, not built

| Step | What has to be true |
|---|---|
| 1. Month closed | Nothing in it is being checked |
| 2. Asked for | Above the smallest amount; the account of the guide is confirmed |
| 3. Who and tax | Checked **by the payment provider**. We keep "confirmed" and a date, never the documents |
| 4. Approved | By a second person, not the one who changed the agreement |
| 5. Sent | One key for each payout, so that a repeat does not pay twice |
| 6. Paid | Only when the provider says so. Sent is not paid |
| 7. Failed or returned | The amount is available again, by a new entry |
| 8. Taken back later | A minus in the next month. Nobody is asked for money back automatically |

## 6. Before any real money

Not legal or tax advice: a list of what a professional has to answer.

| Kind | Needed | Who |
|---|---|---|
| Legal | A contract with guides: licence, withdrawing content, share, changes with notice, disputes, what happens after the end | Owner, lawyer |
| Legal | Who sells to the customer, terms of sale, right to cancel for digital content | Owner, lawyer |
| Legal | Privacy: basis for keeping records of earnings, Privacy Notice, how long | Owner, adviser |
| Tax | VAT of digital sales in the country of the customer, invoices of guides, duties of platforms to report sellers | Accountant |
| Money | Whether holding money for others needs a licence, or the provider does it | Lawyer, provider |
| Money | Provider with payouts to the countries of the guides, prices, smallest amount, currencies | Owner |
| Money | Apple and Google take a part and pay later when sold in an app | Owner |
| Work | Who accepts work, who looks at held events, who answers a dispute, in how many days | Owner |
| Work | Comparing our book with the provider's every day; an alarm when they differ | Engineering |
| Work | Backup, access of two people, log of each change | Engineering |

## 7. Order of work

| Step | What | Needs |
|---|---|---|
| E1 | Demo of rules and page | **Done** |
| E2 | Look at the demo with one or two guides, decide Q7 | Product side |
| E3 | Contract and legal, tax and money answers of section 6 | Owner |
| E4 | Credits and purchases ([Q3](QUESTIONS.md#q3-family-audio-and-credits)) | E3, provider |
| E5 | The book as a migration, side by side with real sales, without payouts | E4, a yes |
| E6 | First payout by hand to one guide, then the provider | E5, a yes |

## 8. Files and tests

| Part | File |
|---|---|
| Rules | `supabase/trial/earnings.sql` |
| Invented events | `supabase/trial/earnings-demo.sql` |
| Page | `earnings.html`, part of the one app; without the switch `creator_earnings` it shows nothing |
| Away again | `supabase/trial/cleanup.sql` |

| Test | Shows |
|---|---|
| `tests/earnings.mjs` | Each rule of section 3, that it cannot be money, who sees what, and over 200 generated events in a mixed order against sums worked out apart |
| `tests/race.mjs` | On a real PostgreSQL: one event told ten times at once, six refunds at once, five payments at once |
| `tests/earnings-page.mjs` | The page: labels always there, sums equal to the book, nothing to pay with, phones, axe |
| `tests/trial.mjs` | The demo goes in and out completely |
