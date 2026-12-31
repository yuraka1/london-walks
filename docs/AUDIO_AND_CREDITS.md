# Family audio and credits: review and proposal

30 December 2026, by Claude. **A proposal.** Steps 0 and 1 are built in the branch, for free audio only: [AUDIO_STEPS_0_1.md](AUDIO_STEPS_0_1.md). Of credits and charges nothing is built, and nothing at all is applied. Section 1 is confirmed. The questions are [answered](QUESTIONS.md#answers-q3), and **where an answer differs from a recommendation below, the answer counts**: going on after the free start is always a tap of the listener (A); with two families the listener chooses (D); nothing is kept for listening without a connection yet (N). Steps 0 and 1 may be prepared in the branch only.

Reviewed: branch `feature/backend-ai-modularisation-plan` at `2d8e01a`, and the live Supabase project, reading only.

Four kinds of statements are kept apart:

| Mark | Kind | Where |
|---|---|---|
| **C** | Confirmed by the owner in the requirements of 30 December | Section 1 |
| **T** | Technical requirement that follows from C or from how the app works | Section 4 |
| **Q3 A–P** | Not decided | [QUESTIONS.md](QUESTIONS.md#q3-family-audio-and-credits) |
| **R** | Recommended by Claude, needs a yes | Sections 5 to 10; whatever is written there is a proposal |

## 1. Confirmed product decisions

These count wherever an older document says something else.

| | Decision |
|---|---|
| C1 | A family travels together, and each person listens for themselves: no common playback, no common session, no common start or end, no talking between phones |
| C2 | A place has many fragments, by several creators. Each fragment has a place, a creator, a language, an audience (children, adults, general), a topic, a length, an identity and a version |
| C3 | Credits belong to the family: one balance, no balance of one person. Every eligible member uses it |
| C4 | Use and charge are written down for the person who listened. Who does not listen costs nothing. What one person hears never makes a second charge for somebody who heard it before |
| C5 | What is charged is one person's qualifying listening to one fragment. Nothing for a fragment not heard, nothing for hearing again what was charged to that person. Two people with the same fragment are two events |
| C6 | **The threshold is not approved.** The 80% mentioned earlier is not a decision and must not get into code |
| C7 | The debit and the record of the listening happen together or not at all, and only once |
| C8 | From every charge there is a way back to the listener, the entry in the wallet, the fragment, the creator with the terms that applied, and the royalty. It survives copying into another walk |
| C9 | Rates and payment rules of royalties are not invented |
| C10 | The server decides about money. What a phone reports is not enough proof for a charge |

## 2. What was looked at

- **Database:** `supabase/schema.sql`, the 4 fixes, all 33 migrations, the way back. Live: tables, extensions, storage.
- **Functions:** `meet-push`, `nearby-places`, `plan-trip`.
- **Page:** `guides.js`, `guide-screen.js`, `cloud.js` (family, roles, simple view, guides), `sw.js`; a search for sound, credits, payment and royalties in every file.
- **Tests:** `access.mjs`, `race.mjs`, `rollback.mjs`, `invites.mjs`, `db.js`, `all.mjs`.
- **Documents:** all in `docs/`, `creators/index.html`.

## 3. What there is, against what was agreed

| Agreed | Today | Verdict |
|---|---|---|
| Audio fragments | No player, no sound file, no bucket in Supabase Storage, live or in the branch | **Missing** |
| Several fragments for a place | Texts only, and always **one**: `place_guides` one for a place and language, `route_guides` one for a place of a walk, `trip_guides` one for a place of a trip ("theirs stays, nobody writes over it") | **Other rule.** Good for texts, not usable for audio |
| Audience | One text for all, with a line "for kids" in it (`items[].kids`) | **Missing** |
| Version | `place_guides` is overwritten, the text of before is gone | **Missing** |
| Creator | `place_guides` keeps *on purpose* no name of who made it. The page for creators is a page only: no account, no upload, no terms | **Missing** |
| Place that everybody means | `places.osm`, the number on OpenStreetMap, shared by all. A stop of a walk has only its name and address; the number is kept on the phone (`lw-osm`) and found again when needed | **There, usable.** A stop without a number shows no audio |
| Family | `families`, `family_members` with owner, admin, member; `is_family_member`, `can_manage_family`, invitations, removing somebody | **There, usable** |
| One family for a person | Not guaranteed. A person can be in several; the app silently takes the one joined last | **Open:** Q3 D |
| Who may spend | Roles say who may *change* things. `member` gets the simple view; it is not an age | **Open:** Q3 E |
| Credits, wallet, payment | Nothing, live or in the branch. `ai_runs` counts what *we* pay for AI, `places_usage` counts searches. Neither is money of a family | **Missing.** There is no wallet that could be reused |
| Once only, also when asked twice | Pattern there: `begin_ai_run` takes a number made by the caller, `unique (user_id, ask)`; `trip_lock` has one order of locks, tested on a real PostgreSQL | **Patterns there, usable** |
| Server decides | Closed tables and functions that check the caller, everywhere | **There, usable** |
| Independent phones | Nothing ties the phones together. The only thing in common is the walk | **Fits** |

### Assumptions in older documents that do not fit

| Where | It says | Now |
|---|---|---|
| `creators/index.html`, approved text in [PLAN_Q1_Q2.md](PLAN_Q1_Q2.md#7-page-for-creators-exact-changes) | A creator may earn when content is "selected for and used in a **paid tour or experience**" | The unit is now **one person hearing one fragment** (C5). Both can be true, but nobody has said so. The text is not changed: Q3 I |
| [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md) | The whole journey works without an account | No account, no family, no wallet. What a guest hears is open: Q3 M |
| [AI_BACKEND_MIGRATION.md](AI_BACKEND_MIGRATION.md) | "Reuse existing guide structures" | Right for texts. Audio needs its own tables, see above |
| Same, "usage events" | Counting clicks and plans | Statistics. They must never decide about a charge |
| Answer D in [QUESTIONS.md](QUESTIONS.md#answers-a-to-e) | Identity, ownership, licence, use and royalty records come before the first creator content | Still right. This document is that design |
| An earlier remark: one phone for the whole family is fine | One phone, one account | The server then sees one listener. C4 cannot be kept for people who share a phone: Q3 B |
| [Question R](QUESTIONS.md#questions-q-and-r) | Deleting an account | Records of money must outlive an account without its name. Must be decided together: Q3 L |

## 4. Technical requirements

| | Requirement | From |
|---|---|---|
| T1 | The charge is unique for (listener, fragment) in the database, not only in code | C5, C7 |
| T2 | Debit, ledger entry and charge are one transaction. A balance is never below zero | C7 |
| T3 | The unique rule does not name the family: who changes the family is not charged again | C5 |
| T4 | A charge keeps what applied then: version, price, rule, creator, terms. Later changes do not touch it | C8 |
| T5 | A version that was published is never changed. New sound or new terms: a new version | C2, C8 |
| T6 | The ledger only grows. A correction is a new entry | C7 |
| T7 | A walk, a copy or a trip points at the fragment and never holds its sound or its text | C8 |
| T8 | Time is measured by the clock of the server. The phone can only make a charge later or not at all, never earlier | C10 |
| T9 | When something is unclear, nobody is charged | C5 |
| T10 | The rest of a paid sound is not handed out before the charge is recorded | C10 |
| T11 | Deleting a family or an account must not delete ledger, charges or royalties. Today everything of a family goes with it (`on delete cascade`) | C8 |
| T12 | Nobody in the family sees **what** another person listened to, unless decided otherwise. The total is common | Privacy; Q3 F |

## 5. The threshold: options (R)

A server cannot know that somebody heard something. It knows what it handed out, to whom, and how much time has passed.

| Option | For | Against |
|---|---|---|
| 1. At "Play" | Simplest. Cannot be avoided | Pays for a wrong tap. Hard to call "listened", against C5 |
| 2. After a short time, 30 seconds | Forgives a wrong tap. Easy to explain. [Spotify counts a stream from 30 seconds](https://support.spotify.com/us/artists/article/how-we-count-streams/) | If the whole file is already on the phone, a changed app stays silent and hears it for nothing |
| 3. After a share, for example 80% | Feels fair: heard nearly all of it | The phone has everything long before. Whoever stops at 79% pays nothing and the creator gets nothing. An honest app that loses its connection near the end does the same. Many reports for a long fragment |
| 4. At the end | Fairest for the listener | The same as 3, stronger |
| **5. A free start, then the rest** | The first 30 seconds are free. The rest is handed out **in return for** the charge, so nothing depends on what a phone says | The sound is kept as two files, cut at a pause. Needs a connection at second 30 |

**Recommended: 5.** Free for the first 30 seconds, or half of a fragment shorter than a minute. The first file runs on to the next pause, up to some 15 seconds more, so there is time to fetch the rest. In words for a visitor: "The first 30 seconds are free. Then it takes 1 credit."

The number stands in a table with a date, not in the code, and each charge notes the rule it was made under.

**To be tried first on a real iPhone:** a web app on the home screen may stop its sound and its code when the screen locks ([reported since 2019](https://bugs.webkit.org/show_bug.cgi?id=198277), reports go on). With option 5 a phone put into the pocket too early would end after the free start. If that is so, the way out is a tap on "Keep listening", which is also a clearer yes to paying.

## 6. Data model (R)

Eight tables, none of the present ones changes. All closed; only functions read and write, as everywhere here.

```
places (there)      creators ── creator_terms
   │                    │             │
   └── audio_fragments ─┘             │
            │                         │
       audio_versions ────────────────┘
            │
      audio_sessions ── audio_charges ── wallet_entries ── family_wallets ── families (there)
```

| Table | Holds | Rules |
|---|---|---|
| `creators` | Public name, account if there is one | The account may go (`set null`), the creator stays |
| `creator_terms` | Which text of the terms this creator accepted, when, what is allowed | Never changed. **No rate in it until one is approved** |
| `audio_fragments` | `osm` of the place, creator, language, audience, topic, title, price, the version of now, state | This number is the identity for C5. Any number for one place |
| `audio_versions` | Number, length, the two files with their SHA-256, terms, from when, withdrawn when | Never changed after publishing |
| `audio_sessions` | Who, which version, the price that was shown, since when by the clock of the server | Number made on the phone. A new price counts from the next Play. No sound position, no location. Deleted after some days if nothing was charged |
| `family_wallets` | Family, balance, `check (balance >= 0)` | One for a family. The family may go (`set null`), the wallet stays |
| `wallet_entries` | Plus or minus, kind (added, listened, given back, corrected), the charge, a unique number | Only grows. The sum is the balance, checked every night |
| `audio_charges` | Listener, fragment, version, session, wallet, price, rule, creator, terms, time | **`unique (listener, fragment)`**. The listener may go (`set null`), the rest stays |

Not needed now: tables for royalties (section 8), purchases, playlists. The rule of the threshold is a small settings table or one row, to be chosen when it is decided.

**Files:** one private bucket. Supabase Storage asks a [policy in the database](https://supabase.com/docs/guides/storage/security/access-control) before it signs an address, so the policy can say: the free start of anything published; the rest only with a charge of this person for this fragment, or when the fragment is free. The list of files stays closed. **No new Edge Function is needed.** An address lives some minutes; whoever has it can use it until then.

**Room:** speech at 64 kbit/s takes about 1.4 MB for 3 minutes. The free plan has [1 GB of files](https://supabase.com/docs/guides/storage/pricing) and [5 GB of traffic a month](https://supabase.com/docs/guides/platform/manage-your-usage/egress): about 690 fragments, or 3,400 full listenings a month. Enough for a trial.

## 7. From the place to the charge (R)

| Step | On the phone | On the server |
|---|---|---|
| 1 | Opens a place of the walk | `audio_here(places, language)`: all fragments with creator, language, audience, topic, length, price, and "you have it already" |
| 2 | Chooses by audience, creator, language, topic | – |
| 3 | Play | `start_listening(number, version)` notes the time. The free start is fetched. Nothing is charged |
| 4 | Goes on past the free start | `keep_listening(number)` answers `had`, `charged`, `early`, `no_credits`, `no_family`, `not_allowed` or `gone` |
| 5 | Plays the rest | Handed out only after `had` or `charged` |
| 6 | Hears it again, on any phone of this person | `had`, no charge. The file may stay on the phone |

Nothing goes to other phones. The family sees one balance; it is read again when the page opens and after each charge.

### What happens in step 4, in one transaction

1. Hold the own account, then the own membership in the family, then the wallet. Always in this order, like `trip_lock`.
2. A charge for this person and fragment is there: answer `had`. This comes before the balance, so an empty wallet never stops a replay.
3. Too little time has passed on the server's clock: `early`. Withdrawn, not a member, not eligible, balance too small: the answer that fits. Nothing is written.
4. Write the charge, `on conflict (listener, fragment) do nothing`. Nothing was written: another phone was faster, `had`.
5. Take the price from the balance and write the ledger entry. If anything fails, all of it is undone.

| What can go wrong | What happens |
|---|---|
| The answer gets lost, the phone asks again | `had` |
| Two phones of one person at the same moment | The second waits for the wallet, then `had` |
| The same, but paying from two families | The unique rule stops the second. Its wallet is not touched |
| Two members, one credit left | One gets it, the other `no_credits`. Never below zero |
| App closed before the threshold | No charge. Starts again free |
| App closed after the charge | `had` |
| Connection lost before the threshold | Ends after the free start, no charge. Nothing is charged later behind the back |
| A changed app reports too early | `early`, by the clock of the server |
| A changed app reports nothing | Gets no more than the free start |

## 8. Royalties (R)

`audio_charges` *is* the record: listener, wallet entry, fragment, version, creator, accepted terms and price stand in one line, written together with the debit.

- **A demo of the calculation exists since 31 December,** only in the trial and with invented events: [CREATOR_EARNINGS.md](CREATOR_EARNINGS.md). It follows the answers I to L of [Q3](QUESTIONS.md#answers-q3). For real royalties this section stays as it is:
- **No table for royalties yet.** Without an approved rule it would hold empty or invented numbers. When there is a rule, a separate calculation reads the charges and writes `royalty_entries` with the charge, the creator, the rule and the amount. It can be done for the past as well, because T4 keeps all it needs.
- **Copying:** a walk that is shared, copied or built into another tour keeps the number of the fragment. So the same person is not charged twice in another tour, and the same creator is named.
- **Change of owner:** a new version with the new creator and terms. Old charges keep the old ones.
- **Several creators in one fragment** (writer and voice) are not in the model: Q3 J. Adding it later means one more table and no change of old charges.
- **Free credits can be turned into money** by a creator who listens to themselves with many accounts. Before royalties are paid, credits given away and own listening need a rule: Q3 I.

## 9. Special cases

| Case | Behaviour | Kind |
|---|---|---|
| Two members, same fragment | Two charges, one for each | C5 |
| Several members, different fragments | Independent; the wallet serves them one after another in milliseconds | C1, T |
| Somebody leaves the family | No new charges from that moment: the membership is held in step 1. What was charged to them stays theirs | T3; the rest Q3 L |
| Somebody joins | May listen at once if eligible. Hears nothing for free because others have paid for it | C4, C5 |
| Not enough credits | Known before Play; the free start works. No debt | R; Q3 G |
| Balance changes while playing | Only the moment of the charge counts. A fragment that has started its rest is never stopped | R |
| Another phone | The charge belongs to the person, not to the phone | C5 |
| Sound is replaced by a better one | New version, same fragment, no new charge | R; Q3 C |
| Content is withdrawn | Not offered any more | T; whether those who paid keep it: Q3 O |
| Money back | A plus entry with the number of the charge; unique, so only once | R; Q3 K |
| Dispute | Charge, session and rule show what was handed out and when. They do not prove that somebody heard it | T |
| Shared phone | Counted for the account that is signed in | Q3 B |

## 10. Order of work (R)

Each step is a yes of its own. Nothing starts before the answers it needs. It does not depend on step 3 of the invitations, and must not hold it up.

| Step | What | Needs |
|---|---|---|
| 0 | One test page with two sounds on a real iPhone, as a home screen app: locked screen, change of file, call coming in | A yes. No database, no charge |
| 1 | Creators, terms, fragments, versions, bucket; the list and the player for **free** fragments | Q3 C, J, M, P; step 0; accepted terms |
| 2 | Wallet, ledger, sessions, charges and their functions, with all tests. In the branch only | Q3 A, B, D, E, G, L |
| 3 | Player and wallet together, on a test project, with credits given by hand | Q3 F, H (price); step 2 reviewed |
| 4 | Calculating royalties | Q3 I, J, K |
| 5 | Buying credits | Q3 H (payment); Privacy Notice; terms of sale |
| 6 | Creators upload by themselves | A design of its own |

Migrations: two, one for content (step 1) and one for wallet and charges (step 2), in the way of the present ones: safe to run again, closed tables, fixed search path, a way back. **Once a family has real credits, the way back closes the functions and never drops a table.**

## 11. Tests that are required

| File | Shows |
|---|---|
| `audio.mjs` (new) | Every answer of step 4; replay; new version; two members; nobody else is charged; empty wallet; leaving and joining; money back once; the same number for another person or fragment refused; nobody writes a table directly; ledger sum equals balance after some thousand random steps |
| `race.mjs`, real PostgreSQL | The same person on two and on ten phones; two families; last credit; charge against leaving the family, deleting the account, withdrawing, money back. No deadlock, never below zero |
| `access.mjs` | Every new table and function for stranger, member, admin, other family, without account; the rest of a file without a charge refused; the list of files closed |
| New page test | Two phones of one family with different fragments at one place: neither changes the other. Lost answer, no connection, reload at second 29 and 31 |
| `t26` and the trips | A copied walk names the same fragment and creator and costs nothing again |
| `rollback.mjs` | Way back with credits in the wallets: nothing is lost |
| By hand | A real iPhone; storage policy on a test project, because the test database has no Storage |

## 12. Risks and what stays as it is

**Stays:** all tables, functions and texts of today; `place_guides` without names; walks, trips, crews, simple view. A phone with an older page sees no audio and loses nothing.

| Risk | What to do |
|---|---|
| Sound stops on a locked iPhone. Then the best use, phone in the pocket, does not work in a web app | Step 0 before anything else |
| Children listen, and what they listen to is written down | As little as possible (no location, no position). Has to be in the Privacy Notice; the owner should get legal advice about children, credits and sale |
| A child spends the credits | Q3 E |
| Money without a payment provider, taxes, terms of sale, app store rules | Step 5 is last. Nothing is sold before |
| A recording can always be copied | Accepted. The policy stops easy sharing, not a recorder |
| A creator uses somebody else's text, music or voice | Accepted terms before publishing (T4), withdrawing at once |
| The model grows before anybody listens | Step 1 has no credits at all: it shows whether families want this |
