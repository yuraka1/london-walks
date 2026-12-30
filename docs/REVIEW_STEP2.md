# Step 2 for review: migrations A and B

30 December 2026, by Claude. Built in the branch `feature/backend-ai-modularisation-plan` only. **Nothing is applied to Supabase, merged or deployed.** The rules come from [DESIGN_INVITES.md](DESIGN_INVITES.md) and answers F to M in [QUESTIONS.md](QUESTIONS.md).

## 1. Files

| File | What |
|---|---|
| [`20270101100000_trip_place_and_captain.sql`](../supabase/migrations/20270101100000_trip_place_and_captain.sql) | Migration A, exact SQL |
| [`20270101110000_trip_invites.sql`](../supabase/migrations/20270101110000_trip_invites.sql) | Migration B, exact SQL |
| [`rollback/20270101_invites.sql`](../supabase/rollback/20270101_invites.sql) | First step of the way back |
| `tests/invites.mjs`, `tests/race.mjs` | New tests: the rules; several people at once |
| `tests/access.mjs`, `tests/db.js`, `tests/all.mjs` | Every new table and function is on the lists; a database "as before migration X" can be built |
| `tests/t27.js`, `t35`, `t37`, `t39`, `t41`, `t46` | One line each: they stay on the database before B until the screens change (step 3) |

## 2. The five points of the approval

| Point | How it is enforced | Shown by |
|---|---|---|
| **One eligibility rule** | One function, `trip_grown_up`: no family role `member` anywhere. Used for asking to join, for the next captain, for allowed inviters and for `create_trip`. No age is asked or stored | `invites.mjs` 2, 3, 5, 13 |
| **Allowed inviters stop when the captain changes** | The trigger that sets the new captain empties `can_invite_by` in the same step. The right to invite needs `can_invite_by` = present captain, so even a forgotten row counts for nothing. Only the new captain can call `confirm_invite_delegates` | 3, 10, race |
| **Already in the trip** | Checked before the invitation is touched, also for somebody who is in through the family. `used_at` stays empty. Without signing in nothing of this is told | 7 |
| **Account deleted after a no** | The request goes with the account. A trigger also empties the note "for whom" on that invitation, because it may hold the name. The test looks for the name and the ID in **every** table | 11 |
| **When somebody came in** | There is no trustworthy time in the present tables. `in_since` is new: set at the moment of the yes. Everybody who is in already gets one and the same moment, that of the migration, and the smaller ID decides. `created_at` is not used | 1, 2 |

## 3. Functions

All `security definer`, with a fixed `search_path`. Refused: an error. "Problem": an answer the screen can explain.

| Function | Who | Answer |
|---|---|---|
| `open_invite(p_token text)` | everybody | `null` for anything that does not work. Signed out: `{}` or the allowed ones of `title`, `city`, `by`. Signed in: `title, city, from, to, kind, crew, organiser, grown_up`, or `{already_in_trip, title}`, or `{state, title}` for whoever used it or already waits in this trip |
| `ask_to_join(p_token text, p_with_family boolean, p_name text)` | signed in | `{state}` or `{problem}`: `gone`, `already_in_trip`, `child`, `name`, `family`, `full` (20 crews). Only a new request uses the invitation |
| `make_invites(p_crew uuid, p_kind text, p_list jsonb)` | captain, confirmed inviter, owner and admins of a family crew | `{invites: [{id, label, token}]}`, 1 to 20 at a time, or `{problem}`: `zone`, `family_crew`, `too_many` (20 open for a crew), `over` (the trip has ended), `waiting` (a grown-up has not said yes to the trip) |
| `my_trip_invites(p_trip uuid)` | organiser: all; captain and confirmed inviter: own crew | List of `id, label, kind, crew, made, until, state, request, name`. Never a token |
| `revoke_invite(p_invite uuid)`, `revoke_trip_invites(p_trip uuid)` | those who see it; organiser | How many were turned off. A request that was made stays |
| `my_requests()` | the person | `id, title, state, asked` for pending, declined, closed, expired |
| `hide_request(p_request uuid)` | everybody who may see it | `true`; `false` while it waits. Hides for this person only |
| `set_can_invite(p_crew uuid, p_user uuid, p_yes boolean)` | present captain, ordinary crew | `true`, or `false` if the person is not in the crew or not eligible |
| `confirm_invite_delegates(p_crew uuid)` | present captain, ordinary crew | How many work again |
| `set_trip_place(p_trip uuid, p_city text, p_zone text)`, `set_trip_preview(p_trip uuid, p_title boolean, p_city boolean)` | organiser | `true`. Only zones the database knows |
| `new_share_link(p_route uuid)` | who may change the walk | New token, new year, the old link ends |
| `share_route(p_route_id, p_stop_ids, p_note, p_name)` | the same | As before, with an optional name. Updating keeps link and end |

**Changed inside:** `create_trip`, `update_trip` (the tick for "join at once" does nothing), `answer_trip_crew` and `answer_trip_person` (organiser only), `leave_trip`, `remove_trip_crew`, `my_trips` (no token; `city`, `zone`, `preview_title`, `preview_city`; `can_invite` for each crew; `members` only for its captain), `open_shared_walk` (`by`).

**Closed for old pages:** `open_trip_invite` and `new_trip_link` answer `null`, `join_trip` says "Open the link again to update the app".

## 4. Who may reach what

- `trip_invites`, `trip_requests`, `trip_requests_hidden`: RLS on, no policy, no right for `anon` or `authenticated`. Only the functions reach them.
- `anon` gets one new function, `open_invite`. `authenticated` gets the ones in the table above. Helpers and triggers: nobody. Checked also with the defaults of Supabase, which open every new function to everybody.
- **Less than before:** somebody of a crew can no longer let a person into the trip, and does not see who asks. That was possible until now.
- No existing policy or table right changes.
- `trip_crews.created_by` may be empty now and no longer deletes the crew with the account.

## 5. Tests

| Test | Result |
|---|---|
| `invites.mjs` | 151 checks |
| `access.mjs` | 73 checks |
| `race.mjs` | 13 checks on a real PostgreSQL 16: eight people with one token, asking while it is turned off, captains leaving at once, accounts deleted at once |
| All tests of the project | RESULT |

GitHub fails, and does not skip, if PostgreSQL is missing there.

## 6. Way back

[RUNBOOK.md](RUNBOOK.md#invitations-steps-2-and-3). Three files, one after the other, and the page of before. Nothing is deleted. The test compares the database before with the one after the way back: every function, right and policy of before is the same, and nothing new can be called. Going forth again works too.

## 7. What was decided while building

1. **`make_invites` has two more answers** than the design, `over` and `waiting`: otherwise it would hand out invitations that never open.
2. **Friends in the crew of the organiser can leave the trip.** Until now nobody of that crew could, not even somebody who was still asking. Only the organiser may not.
3. **The name of the inviter goes with their account too**, from invitations and from shared walks.
4. **`create_trip` follows the same rule:** whoever is a `member` in any family starts a trip that waits for a grown-up. Before, only the newest family counted.

## 8. Remaining risks

1. **The page cannot invite between steps 2 and 3.** Database and page go live together, the database first. Old links stop working at that moment. Today there are no trips in the live database.
2. **Wrong tokens are not counted.** They find nothing (128 random bits), but anybody can send many. That is step 4.
3. **Accounts deleted at the very same moment** in one crew can make the database refuse one of them ("deadlock"). Nothing is done by half, the second try works. Tested.
4. **Names outside the tables.** Our functions write no names or tokens to logs. Backups of Supabase keep a deleted name until they run out; that belongs into the Privacy Notice.
5. **PostgreSQL 16 in the tests, 17 live.** Nothing here is known to differ. Before applying: look at the live schema again, reading only.
6. **Not tried on Supabase itself.** Only local databases were used.
7. **Open product points:** [N to P](QUESTIONS.md#questions-n-to-p).
