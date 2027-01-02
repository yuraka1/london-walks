# Private invitations: everything for the fresh review

2 January 2027, by Claude, for ChatGPT. Migrations A and B, the screens, the way back, what is open. **Nothing is applied, nothing is live, and the screens are not in the page of release 132.** Rules: [DESIGN_INVITES.md](DESIGN_INVITES.md). Reviews before: [REVIEW_STEP2.md](REVIEW_STEP2.md). Design R: [DESIGN_ACCOUNT_HANDOVER.md](DESIGN_ACCOUNT_HANDOVER.md).

## 1. New since the last review: read this first

**The live database is not in the order of the files.** A and B carry the numbers of 1 January and are not applied; everything up to `20270117` is. So on the live database they would come **last**. Tried on a database in that order, two things went wrong:

1. **B would put its own text of `share_route` and `open_shared_walk` over the newer one** of `20270114100000_closed_places.sql`. Places that are only for people with access would then stand in public links. A comment in that file said to run it once more; the runbook of the invitations did not.
2. **The switch `together` would not cover the two new tables,** because `20270111` sets its triggers only on tables that are there.
3. **The way back of the runbook** asked to take back `20270114` first. On the live database that needs the way back of the children's links before it, and **that deletes the children and their ideas.**

What was done: one prepared file, `supabase/live/after_invites.sql`, applied nowhere. It brings back the text of `closed_places`, word for word, and sets the two triggers. It is the last step forth and the last step back. Then, shown by `tests/live-order.mjs`:

- forth: functions, rights, triggers, policies, tables, columns and rules are the same as from the files in their order;
- back: every function, right, policy, table and trigger is as before, no child is touched, and `20270114`, `20270116`, `20270117` stay as they are.

A and B themselves are not changed: their last change was on 30 December (`74cfdfb`).

## 2. Files and hashes

sha256 of the files as they are in the commit of this page:

```
a7c4efff23087003eda5b071f817ba0471317f229112e7d45cb050105c6d45ff  supabase/migrations/20270101100000_trip_place_and_captain.sql
18c16aadeeee667a3bb6d92b8dcc1b9693f5b98acf8bf7bc19d1601cf46da497  supabase/migrations/20270101110000_trip_invites.sql
f303e4dee7e492898a4fa0a91362962081595896d1334bbd327c1de6ce204ccc  supabase/live/after_invites.sql
a820f30c79f9cf0ad29e4a108dc13a887c8267add5033f4c4ab527c9a656a67b  supabase/rollback/20270101_invites.sql
64d3c0906aac1af7fba2fe5f7404210242ac6e5cb318be7fcb9c2736470bf86b  supabase/migrations/20261227003900_trips_and_crews.sql
72f881754d36e6fff2c24d59be25b275043666a7167d93c9711e0a2831864094  supabase/migrations/20261231100000_links_expire.sql
52db93837047a9c2c7d395a1dbfe91a8f589a970e719c537369ed917f47d4e3c  later/invites.js
64b72ed0287bd1af082fdbef7a1036f005ca98b87963f6207916d02bec5fe34e  later/invites.css
```

Check: `sha256sum` on the same names. Different: this page is no longer right.

## 3. Who may do what

Read from the database that the files make, not from the files.

**Tables** `trip_invites`, `trip_requests`, `trip_requests_hidden`, `trips`, `trip_crews`, `trip_people`, `trip_links`: row level security on, no policy, no right for `anon` or `authenticated`. Only functions reach them.

| Without an account | |
|---|---|
| `open_invite(text)` | The only new one. `open_shared_walk` as before; `open_trip_invite` answers nothing any more |

| Signed in | Who the function lets through |
|---|---|
| `make_invites`, `my_trip_invites`, `revoke_invite` | Captain; who the captain of today allowed; owner and admins for a family crew. The organiser sees and turns off all |
| `revoke_trip_invites`, `answer_trip_crew`, `answer_trip_person`, `remove_trip_crew`, `update_trip`, `set_trip_place`, `set_trip_preview` | Organiser |
| `set_can_invite`, `confirm_invite_delegates` | Captain of an ordinary crew |
| `ask_to_join` | Whoever has an unused token and is `member` in no family |
| `my_requests`, `my_trips` | The person, about themselves |
| `hide_request` | Who may see it, for themselves only |
| `new_share_link`, `share_route` | Who may change the walk |
| `create_trip`, `leave_trip` | As before |
| `new_trip_link`, `join_trip` | Closed: nothing, and "Open the link again to update the app" |

Nineteen helpers and triggers: nobody can call them. All are `security definer` with a fixed `search_path`, but three that need no rights. Shown by `access.mjs`, also with the defaults of Supabase that open every new function (`rollback.mjs`).

## 4. Tokens

| Claim | How | Shown by |
|---|---|---|
| Cannot be guessed | 16 random bytes of the database, 128 bits | `invites.mjs`: "a token of 128 bits, only its fingerprint is kept" |
| Nobody can read it later | Only sha256 is stored; told once, by `make_invites` | the same; `invites-page.mjs`: after "Done" it is neither on the page nor on the phone |
| Does not reach a server by opening the link | It stands behind `#` | `invites-page.mjs` |
| Nothing private before signing in | `{}` or what the organiser ticked | `invites.mjs`, whole answers compared; `invites-page.mjs`, `journeys.mjs invitation` |
| Every failure looks the same | `null` for wrong, used, turned off, ended, deleted | the same |
| Works once | The trip is locked, then the invitation; a request and `used_at` in one step | `race.mjs`: eight people at once, one request and seven times "gone" |
| Used and turned off at once | One of the two, never both | `race.mjs` |
| Looking, a mistake in the name, being in the trip already | Do not use it up | `invites.mjs`, `invites-page.mjs` |
| Nobody is in without a yes | `status = 'asking'` until the organiser answers | `invites.mjs`, `journeys.mjs`: no plan and no crews before |

## 5. When it ends

24 hours after the last day has ended **where the trip is**, one year at the latest. Days without a zone: nothing can be made. The zone is chosen from the place by the organiser; the phone is never asked. The database takes only names it knows, so no `CET`, `+02` or `posix/…`.

Shown by `invites.mjs`: Prague over both changes of the clock and on the short day, Auckland, Los Angeles, one day only, changed dates. It is worked out at each question, so no clock has to run.

## 6. Accounts and captains

| Case | Result | Shown by |
|---|---|---|
| Captain leaves or deletes the account | Who is longest in the crew and may, follows. Nobody: the crew ends, its invitations are off | `invites.mjs` 2, 3, 11; `race.mjs` |
| Who the captain before had allowed | Stopped at once, until the new one confirms | the same |
| Several go at once | No deadlock, one captain | `race.mjs`, 24 rounds of the mixed case |
| The inviter deletes the account | The shown name goes, the invitation stays | `invites.mjs` |
| The one who asked deletes the account | Request, name and the note "for whom" are gone from every table | `invites.mjs` |
| Founder of a family | **Cannot delete the account, as before.** The trigger of A changes nothing about that. Nothing is done by half | `invites.mjs`, `account-delete.mjs` |
| An admin who made walks or a family trip | **Can be deleted today, and takes them along.** Older than A and B; found while writing R | `account-delete.mjs` |

**Deleting an account is not generally available, and A and B do not make it so.** R says what has to come first. R needs no change in A or B: [the contract](DESIGN_ACCOUNT_HANDOVER.md#together-with-the-invitations).

## 7. Forth and back on the live database

**Forth,** each with the owner's word: look at the number of trips, crews and links, reading only; backup; in **one** transaction A, B, `supabase/live/after_invites.sql`; compare functions and rights with the test database; advisors; then the page with the screens, for testers first.

**Back,** in one transaction: `supabase/rollback/20270101_invites.sql`, `20261227003900_trips_and_crews.sql`, `20261231100000_links_expire.sql`, `supabase/live/after_invites.sql`. Then the page without the screens, with a higher number. **Not** the ways back of `20270114` and later.

What stays: three closed tables, new columns, closed functions, triggers for captains, one of them on `auth.users`. `trip_crews.created_by` may be empty. Invitations that were sent open nothing; requests that wait can be answered by the old page; forth again, they work again.

Evidence: `rollback.mjs` (files in their order), `live-order.mjs` (order of the live database), the last step of `race.mjs` (a real PostgreSQL with trips under way), and t26, t27, t35, t37, t39, t41, t46 on the database after the way back.

## 8. Misuse, and the gate before the launch

| Risk | Today | Left |
|---|---|---|
| Guessing tokens | 128 bits, one answer for everything | None in practice |
| Sending wrong tokens as load | Nothing stops it: `open_invite` is open to everybody and looks in the table once | **Real.** The database is shared with the whole app |
| Requests as a nuisance | One token, one request; 20 crews in a trip; 20 open invitations of a crew | Low |
| A link that was passed on | One use, and the organiser sees name and account before the yes | The organiser has to look |
| Collecting names | Before signing in only what was ticked | Low |
| Invitations as spam | Nothing is sent by us; the person sends the link | None |

**Proposed gate.** All of it before everybody can invite:

1. A, B and the third file live, compared, one week without trouble.
2. The switch `together` on `testers` first: the database itself refuses new invitations and requests from everybody else (`together_door`). It is the brake, without a new version.
3. Wrong tokens are counted: hourly totals, no addresses, no tokens. It is the small part of [migration C](DESIGN_INVITES.md#5-migration-c-link_guard-only-a-design), and needs no address.
4. A pause for whoever sends many wrong ones: by account when signed in; by address only if the check of the header on the test project passes.
5. Or, instead of 4: the owner says in writing that the load is accepted, with the numbers of 3 in front of them.

`open_invite` only reads, so the switch does not stop it. Should it be needed: taking the right of `anon` away stops guests at once, and people who are signed in go on.

## 9. Tests

| | |
|---|---|
| `invites.mjs` | 209 |
| `access.mjs` | 74 |
| `race.mjs`, a real PostgreSQL 16 | 22 |
| `rollback.mjs` | 16 |
| `live-order.mjs`, new | 15 |
| `account-delete.mjs`, new | 14 |
| `invites-page.mjs`, the screens | 52, with `LW_AXE` 55 |
| `journeys.mjs`, the part `invitation` | 4 |
| Everything | `JOBS=2 node all.mjs`, 2 January 2027: 4707 checks in 131 runs, none failed, no live AI asked. Run by Claude, not by the reviewer |

```
cd tests
node invites.mjs; node access.mjs; node race.mjs; node rollback.mjs; node live-order.mjs; node account-delete.mjs
node --experimental-strip-types invites-page.mjs
JOBS=2 node all.mjs
```

## 10. What is not shown

1. **Nothing was tried on Supabase.** Local databases only. The live one runs PostgreSQL 17, `race.mjs` 16.
2. No real phone, no real Google sign-in on the way back to an invitation.
3. No measured load on `open_invite`.
4. A trip one asked for and whose invitation ran out stands as "You asked to join" and, beside it, "Nobody answered in time".
5. The screens in the dark look are made from the styles of the page; while they wait in `later/` the dark file does not know them. They were looked at before they moved.
6. Crews of before without anybody who may be captain would keep an empty one. There were none in the live database when it was last counted, 30 December.

## 11. Asked of the review

- Are A, B and the third file together ready to be put before the owner?
- Is the gate of section 8 right, and is 5 an acceptable way around 4?
- Does the contract with R hold?
