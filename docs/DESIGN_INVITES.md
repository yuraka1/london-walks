# Technical design: invitations and shared walks (steps 2 to 4)

30 December 2026, by Claude, after answers F to I. **Step 2 is built in the branch and waits for review: [REVIEW_STEP2.md](REVIEW_STEP2.md), which is newer where the two differ. Steps 3 and 4 are only planned. Nothing is applied or live.** The rules are in [QUESTIONS.md](QUESTIONS.md), the order of work in [PLAN_Q1_Q2.md](PLAN_Q1_Q2.md). Where this file and sections 2, 3 and 6 of the plan differ, this one is newer.

## 1. What F to I change

| Answer | In the design |
|---|---|
| F. A family crew only starts new crews | `make_invites` refuses kind `crew` for a family crew, and `ask_to_join` checks it again. Nothing in this flow touches `family_members` |
| G. The captain leaves | A rule in the database, not in each function: whichever way somebody goes, leaving, removal or a deleted account, the next captain is set in the same step |
| G. Nobody suitable is left | The crew ends, its open invitations are turned off, waiting requests to it are closed |
| G. Permissions to invite | Tied to the captain who gave them. A new captain sees them and confirms; until then they do not work |
| H. Declined requests | A table of their own, kept with the trip. "Hide" is a separate mark for each person |
| I. Watching | Totals in a closed table, read in the SQL editor of Supabase, described in the runbook. No message, no screen |

## 2. Migration A: `trip_place_and_captain`

```sql
alter table trips add column city text check (char_length(city) <= 120),
  add column time_zone text,                       -- checked against pg_timezone_names when set
  add column preview_title boolean not null default false,
  add column preview_city boolean not null default false;

alter table trip_crews add column captain uuid;   -- no key on purpose, see "One order" below
update trip_crews set captain = created_by where family_id is null;
alter table trip_crews alter column created_by drop not null;   -- and its key: on delete set null, was cascade

alter table trip_people add column in_since timestamptz,        -- when membership began; never use request-created time as a proxy
  add column can_invite_by uuid references auth.users(id) on delete set null; -- NULL while a delegation awaits new-captain confirmation
-- Backfill legacy active members with a single migration-time cohort timestamp (or a
-- verified existing membership-approval timestamp if the current schema has one).
-- Do not use created_at: it records when they asked, not when they joined.
```

**Captain.** A crew without a family has one, in `captain`. For a family crew it stays empty, and the owner and admins of the family are authorised to manage invitations. Captain eligibility is a product rule based on the app's existing family role, not a verified age claim: a family `member` is ineligible; a family owner/admin is eligible. Accounts with no family `member` role are eligible. Do not collect or infer a date of birth.

**The present captain is an exception (N).** Whoever is captain stays captain and may go on inviting, also when a family makes them a `member` later. The rule above counts for becoming captain, for being allowed to invite and for opening an invitation, not for the captain who is there. In `trip_can_invite` the line of the captain must not ask `trip_grown_up`.

**Name of a crew (P).** When the account that made a crew is deleted and the crew lives on, it is called "Crew". A trigger does it in the same step in which `created_by` becomes empty. Nobody can tell a chosen name from the name of a person, so it counts for every crew. The crew of a family is then called "Family" ([Q](QUESTIONS.md#answers-q-and-r)).

**One order.** Whatever changes who is in a trip locks the own account, the trip, the crew, the invitation, in this order (`trip_lock`). Deleting an account holds the account already, so a trigger on `auth.users` takes its trips next. `captain` has no foreign key: with one, choosing the next captain would wait for the account of that person, and two people who go at once would wait for each other. So the column alone proves nothing. Two rules keep it right: the captain changes in the step in which that person goes (`trip_captain_left`), and at the end of every transaction the database checks that the captain of an ordinary crew is somebody who is in it, whoever writes (`trip_captain_is_there`). A new captain also has to be eligible; whoever is captain already is not asked again (N).

**For later tables.** `trips_of_account` says which trips are locked before an account is deleted. A new table or column that ties an account to a trip and decides who is in it, who made it or who made a crew belongs there. A test lists all such columns and fails when a new one appears. The trigger runs for every deleted account and an error in it would keep the account: it only locks, nothing that can fail is ever added.

**Succession**, a trigger after a person leaves `trip_people`: only for crews without a family, only when the captain went. Next is whoever is in, is captain-eligible under the rule above, and has the earliest `in_since`, then the smallest user ID. Nobody: the crew is deleted. For existing memberships without a trustworthy join timestamp, use one migration-time cohort timestamp so the stable user-ID tie-break applies; do not pretend `trip_people.created_at` is the join time. On transfer, set `can_invite_by = NULL` for every currently delegated member in that crew; keep the existing `can_invite` flag so the new captain can see which delegations await confirmation. A second trigger, before a crew is deleted, turns off its open invitations and closes requests that wait for it.

Tried in a throwaway database, outside the project: captain leaves, captain deletes the account, several leave at once, two accounts deleted at once, only a child left, somebody else leaves. The right person followed each time, and no crew was left without a captain.

## 3. Migration B: `trip_invites`

```sql
create table trip_invites (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  crew_id uuid references trip_crews(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('crew','new')),
  token_hash text not null unique,                 -- SHA-256; the token has 16 random bytes
  label text check (char_length(label) <= 60),
  shown_name text check (char_length(shown_name) between 1 and 60),   -- NULL: not shown; empty strings rejected
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  used_at timestamptz
);
create table trip_requests (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null unique references trip_invites(id) on delete cascade,   -- one token, one request
  trip_id uuid not null references trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  crew_id uuid references trip_crews(id) on delete set null,
  name text not null check (char_length(name) between 1 and 60),
  state text not null default 'pending' check (state in ('pending','approved','declined','withdrawn','closed')),
  asked_at timestamptz not null default now(),
  answered_at timestamptz,
  answered_by uuid references auth.users(id) on delete set null
);
create unique index on trip_requests (trip_id, user_id) where state = 'pending';
create table trip_requests_hidden (
  request_id uuid references trip_requests(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  primary key (request_id, user_id)
);
alter table route_shares add column shown_name text check (char_length(shown_name) between 1 and 60);
```

All closed for `anon` and `authenticated`, RLS on. An index for every foreign key.

**When an invitation works:** not used, not turned off, the crew is in, the trip is open, less than a year old, and before `((last day + 1) at 00:00 in the zone of the trip) + 24 hours`. Dates without a zone: it does not work. The end is worked out each time, so it follows changed dates.

**Shared walk:** updating keeps the end; a new link gets a new year and ends the old one.

## 4. Functions

`security definer`, fixed `search_path`, not callable by anybody not named here.

| Function | Who | Answer |
|---|---|---|
| `open_invite(p_token)` | everybody | `null` for anything that does not work. Signed out: only the allowed ones of `title`, `city`, `by`. Signed in: `title`, `city`, `from`, `to`, the single inviting `crew`, `organiser`, `kind`, `grown_up`; if this signed-in user is already in the trip, return `already_in_trip` without consuming the token. For the person who used it: `state` and `title` |
| `ask_to_join(p_token, p_with_family, p_name)` | signed in | `state`, or `problem`: `gone`, `child`, `family`, `already_in_trip`, `name`, `full`. Check existing trip membership before using the token; `already_in_trip` leaves it unused |
| `make_invites(p_crew, p_kind, p_list)` | captain, allowed member | One token for each entry (`label`, `shown_name`), once. Or `problem`: `zone`, `family_crew`, `too_many` (over 20 open) |
| `my_trip_invites(p_trip)` | captain and allowed member: own crew; organiser: all | Label, kind, state, end, name of the person asking. Never a token |
| `revoke_invite(p_invite)`, `revoke_trip_invites(p_trip)` | issuing crew and organiser; all at once: organiser | How many were turned off |
| `set_trip_place(p_trip, p_city, p_zone)`, `set_trip_preview(p_trip, p_title, p_city)` | organiser | yes or no |
| `set_can_invite(p_crew, p_user, p_yes)` | current captain | yes or no. Not for family crews |
| `confirm_invite_delegates(p_crew)` | new captain only | Re-activates existing delegates by setting `can_invite_by` to the new captain for rows whose `can_invite` flag remains true |
| `my_requests()`, `hide_request(p_request)` | the person asking; hiding: everybody who may see it | Pending, declined, closed, expired |
| `new_share_link(p_route)` | who may edit the walk | New token |
| `share_route(…, p_name)` | the same | As today, with an optional name |

**Changed inside, same name and parameters:** `create_trip` (sets the captain, makes no link), `update_trip` (ignores the tick), `answer_trip_crew` and `answer_trip_person` (organiser only, write the request), `leave_trip` (a request becomes `withdrawn`), `my_trips` (no token; people who ask are named only to the organiser), `open_shared_walk` (adds the name).

**Closed on purpose for old pages:** `open_trip_invite` and `new_trip_link` give nothing; `join_trip` says "Open the link again to update the app". `trip_links` stays, closed and unread, and is dropped in a later migration.

**Two at once:** `ask_to_join` locks the trip, then the invitation, checks existing membership before token use, and uses it only if it is still unused. Second place gets `gone`. A signed-in user already in the trip gets `already_in_trip`; the invitation remains unused.

**Way back:** the old functions from the files, as in the runbook. New tables and columns stay and harm nothing. The changed key of `created_by` stays too.

## 5. Migration C: `link_guard`. Only a design

- Tables as in the plan: tries (keyed hash, ten minutes, deleted after a day), settings, hourly totals (90 days, no addresses, no hashes).
- For somebody who is signed in the account is counted, not the address. That needs no header and can be trusted.
- For guests the address is used only if the check below passes. Otherwise guests get no pause, only totals. **Risk that stays:** anybody can send wrong tokens as fast as Supabase lets them. They find nothing, but can cause load.
- The key for the hash is new every day. Until then, whoever has the database could work an address back out of the hash. Totals never can.

**Check of the address**, on a free test project, not on the live one: a function that gives back the headers it sees, called through the public address of that project, once plain, then with made-up `x-forwarded-for` (one value and two), `x-real-ip` and `cf-connecting-ip`, and from two networks. A header passes if the real address is always at the same place and a made-up one never gets there. Needs the owner's yes, because it makes a new project.

**Reading the totals:** SQL editor of the Supabase dashboard, which only the owner can open. The query, normal values and what to do go into the runbook with this migration.

## 6. Tests

New `tests/invites.mjs`, against all migrations in PGlite; the races also against a real PostgreSQL.

- **F:** family crew cannot make kind `crew`; a changed call neither; after a yes the family has the same members and the friend sees no family walk, idea or ticket; ordinary crew has both kinds, and the kind cannot be changed by the recipient.
- **G:** every case of section 2, plus: same time decided by ID; somebody still asking or a child never follows; permission does not work until the new captain confirms; old captain can do nothing afterwards; family owner and admins unchanged; family member who leaves a trip stays in the family; the last one leaves: invitations off, requests closed.
- **H:** who sees a declined request, one by one: organiser, admin of the organising family, captain, allowed member, ordinary member, other crew, other trip, stranger, guest; hiding changes one view only; new invitation works, old record unchanged; trip deleted: nothing left.
- **Tokens:** used twice, passed on, turned off alone and all, two at once, two tokens for one person, taken back.
- **Time:** both changes of the clock, New Zealand, Los Angeles, changed dates, no dates, no zone.
- **Privacy:** the whole answer of `open_invite` compared for signed out, signed in, used by another person; the same `null` for every reason.
- **Old pages:** old calls cannot get anybody in.

`access.mjs` lists every new table and function. `t26`, `t27`, `t35`, `t37`, `t39`, `t41`, `t46`, `t72`, `t76` to `t79` join through the new way (step 3), new `t87` for the screens. For C, prepared only: counting, pause, another address untouched, right tokens uncounted, a missing header never blocks, totals without anything that points to a person.

## 7. Files

Step 2: `supabase/migrations/20270101100000_trip_place_and_captain.sql`, `20270101110000_trip_invites.sql`, `tests/invites.mjs`, `tests/access.mjs`, `docs/RUNBOOK.md`. Step 3: `assets/js/services/cloud.js`, `index.html`, `assets/css/screens.css`, `trips.css`, `sw.js`, tests of the screens. Step 4: `20270101120000_link_guard.sql`.

Between steps 2 and 3 the page of the branch cannot invite. That is in the branch only: both go live together, database first.

## 8. Conflicts with the decisions and resolutions

1. **Adult eligibility (J).** Use the app's existing role signal, not a new age field or an age assertion. A family `member` is ineligible to become captain; a family owner/admin is eligible. An account with no family `member` role is eligible. Apply the same eligibility rule in invitation opening and captain succession. This is an operational eligibility rule, not proof that a person is 18 or older.
2. **Delegated invitation permissions (K).** Delegations are bound to the captain who granted them. On succession, suspend all existing delegated invitation permissions. Add `confirm_invite_delegates(p_crew)`, callable only by the new captain, to reactivate the existing delegates with the new captain as the confirming authority. Until confirmation, delegates cannot create invitations. Invitations already issued remain valid and can still be revoked by the issuing crew/new captain or organiser. The design must persist enough state to distinguish unconfirmed delegations; `can_invite_by` alone is insufficient unless the RPC atomically clears or changes it on succession and restores it on confirmation.
3. **Family member already in the trip (L).** Keep one trip membership per person. If a signed-in person is already in the trip through their family, opening another invitation returns `already_in_trip` (or equivalent UI state), does not create a request, and does not set `used_at`; the invitation remains available for its intended recipient. Do not disclose this to an unauthenticated visitor.
4. **Account deletion after decline (M).** `trip_requests.user_id ... on delete cascade` removes the request and its name when the requester deletes their account. The invitation remains as a used invitation without a requester identity; authorised viewers may see only that it was used, not the deleted person's name or a retained request record. Ensure `my_trip_invites` and every organiser/crew view cannot recover the deleted name from another table or log.
5. **"Captain is removed":** the app can remove a whole crew, not one person from it. The succession rule applies to a captain leaving through the supported membership-removal path; deleting a crew revokes its invitations and closes waiting requests. Do not add a new individual-removal UI as part of this scope.
6. **A crew that ends takes its own places, wishes and votes with it.** That is existing behaviour; the common plan stays.
7. **If the organiser of a trip without a family deletes the account, the trip is gone for everybody.** This remains existing cancellation behaviour.

## 9. Needed before each step

- **Step 2:** product answers F to M are recorded; this design review is approved with the corrections above. Step 2 may now start in the feature branch only. Before any migration is applied, review the final SQL, RPC contracts, RLS/access tests and rollback plan as a separate implementation checkpoint.
- **Step 3:** step 2 implemented and reviewed in the branch.
- **Step 4:** explicit owner approval for a disposable test project, verified trusted-gateway result, and a separate design review. No production gateway or database changes are authorised.
- **Live:** separate explicit owner approval; review `links_expire`, `least_access`, `search_limit_per_person`, and verify current trip data immediately before any live migration.
