# Step 2 for review: migrations A and B

30 December 2026, by Claude. Built in the branch `feature/backend-ai-modularisation-plan` only. **Nothing is applied to Supabase, merged or deployed. Not approved. The corrections of sections 9 and 11 are made, see [10](#10-corrections-made) and [12](#12-second-corrections). Two product questions are open, then it needs a fresh review.** The rules come from [DESIGN_INVITES.md](DESIGN_INVITES.md) and answers F to M in [QUESTIONS.md](QUESTIONS.md).

## 1. Files

| File | What |
|---|---|
| [`20270101100000_trip_place_and_captain.sql`](../supabase/migrations/20270101100000_trip_place_and_captain.sql) | Migration A, exact SQL |
| [`20270101110000_trip_invites.sql`](../supabase/migrations/20270101110000_trip_invites.sql) | Migration B, exact SQL |
| [`rollback/20270101_invites.sql`](../supabase/rollback/20270101_invites.sql) | First of the three files of the way back, not a way back by itself |
| `tests/invites.mjs`, `tests/race.mjs`, `tests/rollback.mjs` | New tests: the rules; several people at once; the whole way back |
| `tests/access.mjs`, `tests/db.js`, `tests/all.mjs` | Every new table and function is on the lists; a database "as before migration X" can be built |
| `tests/t27.js`, `t35`, `t37`, `t39`, `t41`, `t46` | One line each: they stay on the database before B until the screens change (step 3) |
| `creators/index.html`, `tests/t86.js` | Not part of step 2: the approved royalty sentence from Q2 E |
| `docs/`: this file, `DESIGN_INVITES`, `QUESTIONS`, `RUNBOOK`, `SECURITY_FINDINGS`, `STATUS`; `supabase/DEPLOYMENT_CHECKLIST.md`, `tests/README.md` | Brought up to date |

## 2. The five points of the approval

| Point | How it is enforced | Shown by |
|---|---|---|
| **One eligibility rule** | One function, `trip_grown_up`: no family role `member` anywhere. Used for asking to join, for the next captain, for allowed inviters and for `create_trip`. Not for the present captain (N). No age is asked or stored | `invites.mjs` 2, 3, 5, 13 |
| **Allowed inviters stop when the captain changes** | The trigger that sets the new captain empties `can_invite_by` in the same step. The right to invite needs `can_invite_by` = present captain, so even a forgotten row counts for nothing. Only the new captain can call `confirm_invite_delegates` | 3, 10, race |
| **Already in the trip** | Checked before the invitation is touched, also for somebody who is in through the family. `used_at` stays empty. Without signing in nothing of this is told | 7 |
| **Account deleted after a no** | The request goes with the account. A trigger also empties the note "for whom" on that invitation, because it may hold the name. A crew the person made and that lives on is called "Crew" (P). The test looks for the name and the ID in **every** table | 11 |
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
| `my_requests()` | the person | `id, title, state, asked` for pending, declined, withdrawn, closed, expired |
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
- **A trigger on `auth.users`**, before an account is deleted: it only locks the trips of that person. The live database lets our role make it, and has one of the app's triggers there already (looked at, reading only).
- `trip_crews.created_by` may be empty now and no longer deletes the crew with the account.

## 5. Tests

| Test | Result |
|---|---|
| `invites.mjs` | 178 checks |
| `access.mjs` | 73 checks |
| `race.mjs` | 18 checks on a real PostgreSQL 16, see section 10, point 3 |
| `rollback.mjs` | 16 checks |
| Page of before after the way back: t26, t27, t35, t37, t39, t41, t46 | 243 checks |
| All tests of the project, those above included | 2857 checks in 97 runs, none failed |

GitHub fails, and does not skip, if PostgreSQL is missing there.

## 6. Way back

[RUNBOOK.md](RUNBOOK.md#invitations-steps-2-and-3). Three files, one after the other, **and** the page of before: only all of it together is the way back. Nothing is deleted. What is compared and what stays: section 10, point 5.

## 7. What was decided while building

1. **`make_invites` has two more answers** than the design, `over` and `waiting`: otherwise it would hand out invitations that never open.
2. **Friends in the crew of the organiser can leave the trip.** Until now nobody of that crew could, not even somebody who was still asking. Only the organiser may not.
3. **The name of the inviter goes with their account too**, from invitations and from shared walks.
4. **`create_trip` follows the same rule:** whoever is a `member` in any family starts a trip that waits for a grown-up. Before, only the newest family counted.

## 8. Remaining risks

1. **The page cannot invite between steps 2 and 3.** Database and page go live together, the database first. Old links stop working at that moment. Today there are no trips in the live database.
2. **Wrong tokens are not counted.** They find nothing (128 random bits), but anybody can send many. That is step 4.
3. **Some accounts cannot be deleted at all.** Not new and not changed here: the live tables refuse to delete an account that founded a family, sent a family invitation, gave a right on a walk or changed a walk (`on delete restrict` in `families`, `family_invites`, `route_access`, `route_versions`). The app has no button to delete an account. So everything said here about deleted accounts counts for accounts that can be deleted. It needs its own decision before the Privacy Notice promises deletion.
4. **Names outside the tables.** Our functions write no names or tokens to logs. Backups of Supabase keep a deleted name until they run out; that belongs into the Privacy Notice.
5. **PostgreSQL 16 in the tests, 17 live.** Nothing here is known to differ. Before applying: look at the live schema again, reading only.
6. **Not tried on Supabase itself.** Only local databases were used.
7. **The trigger on `auth.users`** stands in the way of every deletion of an account: if it failed, the account would stay. It does one thing, locking, and is tested with accounts deleted at once.


## 9. Product review findings and required corrections

Reviewed against the migrations and rollback file in this branch. **Step 2 is not yet approved as complete.** The implementation is substantial and the reported tests cover the core one-use, access, captain succession and race cases, but the following points must be corrected and re-tested before screens (step 3) begin.

1. **N - current captain exception.** The current captain remains captain and may continue to invite if their family role later changes to `member`. The present `trip_can_invite` captain branch permits this, but this exception is not documented and needs an explicit regression test. Do not apply `trip_grown_up` to the current captain check in a way that silently removes the existing captain's authority. The same person must still be ineligible for a later captain succession or a new delegation under J/O.
2. **P - surviving crew name.** Migration A changes `trip_crews.created_by` to `ON DELETE SET NULL`, but neither migration currently anonymises `trip_crews.name`. A surviving crew can therefore retain the deleted founder's personal name. Add a database-enforced, atomic sanitisation path that changes the name to **"Crew"** when its creator account is deleted, before creator provenance is lost. Add tests for account deletion with a surviving crew, including a request-originated name. Do not rely on client cleanup.
3. **Captain succession lock order.** `trip_captain_left()` locks the crew row but does not first lock its parent trip, whereas the invitation and membership RPCs use trip-then-crew ordering. Align the trigger with the documented global lock order (trip, then crew) and add a concurrent test combining captain departure/account deletion with invitation creation or revocation. The existing race test is useful but does not prove this specific mixed path is deadlock-free.
4. **Withdrawal privacy/history.** The current design retains withdrawn requests, which is approved. Add explicit tests that a withdrawn request remains visible to exactly the authorised viewers, that personal hide does not remove it for the organiser, and that account deletion removes its request/name and any associated request-originated crew name.
5. **Rollback completeness and runbook.** The rollback script is intentionally only the first stage, and the runbook lists the subsequent restoration migrations. Keep that sequence explicit and ensure the rollback test verifies the complete sequence, including old function bodies, grants, table policies and old-page behaviour. Do not describe the first rollback file alone as a complete rollback.

The following parts are otherwise consistent with the agreed decisions: token hashes rather than stored tokens; one token per request; organiser-only approval; generic unavailable responses; pre-auth preview minimisation; destination time-zone expiry; family crews not accepting friends into family membership; account-cascade deletion of request records; and explicit RPC grants/RLS closure.

**Review status:** corrections required in the branch. Do not apply either migration to Supabase. Do not start step 3 screens until these corrections are committed and the updated tests pass, followed by a fresh review.

## 10. Corrections made

30 December 2026, by Claude. Same order as section 9.

| | What changed | Shown by |
|---|---|---|
| **1. N** | The rule was right already; now it is written at the line in `trip_can_invite` and in [the design](DESIGN_INVITES.md#2-migration-a-trip_place_and_captain) | `invites.mjs` 3 and 11: the captain becomes a `member`, stays captain, makes, sees and turns off invitations, decides who else may. The same person never follows as captain again, cannot be allowed or confirmed, and cannot open an invitation. O: owner in one family and `member` in another counts as `member`, whichever came first |
| **2. P** | New trigger `trip_crew_forgets_name`: when `created_by` becomes empty, the name becomes "Crew" in the same step | 11: a name that came with the request, founder still in the crew or gone before; searched for in **every** table and every answer; leaving alone changes no name; somebody else's account changes no name; a deletion that is taken back changes nothing |
| **3. Locks** | `trip_captain_left` locks the trip, then the crew. That alone was not enough: when an account is deleted, the database goes through the crews by itself first. So a trigger on `auth.users` takes the trips before that, all functions use one `trip_lock` (own account, trip), and `captain` has no foreign key any more | `race.mjs`, 24 rounds of the mixed case: captain leaves or deletes the account, while the captain and an allowed person invite, somebody uses an invitation, one and all are turned off, the next captain confirms, leaves too or deletes the account. No deadlock, no second try. **The same test fails with the migrations of before**, also three accounts deleted at once, where a second try was needed in 6 of 6 rounds |
| **4. Taken back** | `my_requests` did not show a request that was taken back to the person; now it does | 11: organiser, owner and admin of an organising family, captain, allowed person and the person see it; member of the family, other person of the crew, other trip, stranger do not. Hidden by each of three: only for that one. Account deleted: request, name and note gone from every table |
| **5. Way back** | The runbook says that only all steps together are the way back. New test for all of it | `rollback.mjs`: 95 functions (text, rights, owner, parameters), 40 tables (rights, RLS), 50 policies (whole text), 101 indexes and 3 triggers are as before. Of 317 columns and 217 rules only `trip_crews.created_by` differs, on purpose. Everything that stays is listed and closed, also with the defaults of Supabase. The page of before is used on that database by seven tests. The way back and forth also runs in the real PostgreSQL with trips under way |

**To look at in the fresh review**

- "Crew" also counted for a crew of a family. Changed later to "Family": [section 12](#12-second-corrections).
- The trigger on `auth.users` is new in this design, and `captain` lost its foreign key.
- Risk 3 in section 8 was found on the way: accounts that cannot be deleted.

Also in this branch, from Q2 E: the approved royalty sentence on the page for creators.


## 11. Fresh review at 9295937

30 December 2026, independent product and implementation review of section 10 and migrations A and B at branch head `9295937d6f278804543bf247582bb222539ca42b`. This is a review of the committed SQL and test source, not a live Supabase test or an approval to apply migrations.

### Verdict

**Step 2 is not approved as complete. Step 3 screens must not start yet.** Corrections 1-5 in section 10 are materially present in the code and tests, but two product decisions remain unresolved and one important integrity limitation needs to be made explicit and tested. Nothing in this review authorises applying either migration to Supabase.

### Review of corrections 1-5

1. **N - present captain exception: addressed.** `trip_can_invite` explicitly exempts the current ordinary-crew captain from `trip_grown_up`; the tests cover the captain becoming a family `member`, continuing to invite and delegate, and losing eligibility after leaving. This matches N.
2. **P - anonymisation: technically present, product scope unresolved.** The `BEFORE UPDATE OF created_by` trigger changes the crew name to `Crew` when `created_by` becomes null. The trigger is atomic with the FK's `ON DELETE SET NULL` update and is not dependent on client cleanup. However, it applies to **all** crews, including family crews. The current tests demonstrate that family crews have no captain and that leaving a family crew does not change family membership; they do not demonstrate deletion of a family founder or decide whether a family crew's chosen name should be discarded. Replacing a family name (for example, a household name) with `Crew` may be an unintended loss of useful family identity. The product owner must explicitly choose whether P applies to family crews too, or whether family crews need a different privacy-preserving name rule. Add a deletion test for the chosen behaviour.
3. **Captain without a foreign key: acceptable rationale, but an invariant is now application/trigger-maintained.** Removing the FK avoids tying captain succession to the lifetime of the auth row, and the account-delete/captain-leave paths are ordered around trip then crew locks. The tests assert that ordinary active crews have a captain who is an active member after the exercised concurrent paths. But the database no longer has a referential constraint proving that `trip_crews.captain` identifies an active `trip_people` row. The first-captain trigger and captain-left trigger cover the expected paths, not every possible direct table write or future code path. Before approval, document this as a deliberate invariant, restrict/avoid direct writes to `captain`, and add a database-level integrity check or a comprehensive test of all supported insert/update/delete paths, including a crew inserted with a null `created_by` and a captain changed directly. Do not claim the no-FK design is self-enforcing.
4. **Locking and auth.users trigger: substantial improvement, not a complete proof.** `trip_account_goes` is a `BEFORE DELETE` trigger on `auth.users` and locks affected trips in ID order before cascading deletes reach `trip_people` and `trip_crews`. `trip_captain_left` then locks trip before crew. The mixed race test exercises captain departure/account deletion alongside invitation creation, use, revocation and delegate confirmation, and checks for deadlocks and invalid captain state. This is a meaningful test of the previously identified lock-order risk. The auth trigger is on the critical path for every account deletion, however: any exception blocks deletion, and its trip-discovery query must remain aligned with every future table that can associate a user with a trip. Add a concise maintenance note and a test for an account with no affected trips, as well as one associated only through each of the three lookup paths (`trips.created_by`, `trip_people.user_id`, `trip_crews.created_by`). The present tests cover several deletion scenarios but do not make that maintenance contract explicit.
5. **Withdrawal privacy/history and rollback: addressed in the reviewed test source.** The expanded invitation tests cover withdrawn-request visibility and personal hide behaviour; the rollback test compares the restored function text/rights/owners/arguments, table rights/RLS, policies, indexes and triggers, and reruns old-page tests through the suite. The runbook's staged rollback remains important: the first rollback file alone is not the complete rollback. The reported totals in section 5 are claims recorded by the branch; this review inspected the test source and did not independently execute the suite.

### Risk 3 in section 8 - account deletion is blocked for some users

This is not merely a wording issue. The existing `ON DELETE RESTRICT` references from `families.created_by`, `family_invites.created_by`, `route_access` and `route_versions` mean deleting an auth account can still fail for users with those records. The new `auth.users` trigger does not remove or resolve those references; it only takes trip locks before deletion proceeds. Therefore the account-deletion behaviour implemented by these migrations is partial and depends on which historical records the account has.

This is old behaviour, not introduced by migrations A/B, but it is a product/privacy decision that must be made before the product promises users that they can delete their account or that all personal data is removed on account deletion. Decide the intended account-deletion policy (for example, retain records with an explicitly defined non-identifying owner/anonymisation path, transfer ownership where appropriate, or block deletion with a clear user-facing explanation and retention policy). Each option has different legal, UX and data-integrity consequences; do not silently change these old foreign keys as part of this step. Record the decision and its scope in the product docs, then align the Privacy Notice and tests. Until then, do not describe account deletion as generally supported or complete.

### Required before a fresh approval

- Record the product decision on whether family crew names also become `Crew` when their founder's account is deleted, and test that exact outcome.
- Make the no-FK captain invariant explicit and protect/test all supported mutation paths, including null creator and direct captain changes.
- Document the maintenance contract for `trip_account_goes` and test its no-trip and each trip-association path.
- Record the product decision for accounts blocked by the existing family/route `ON DELETE RESTRICT` references. Do not change those old constraints without a separately reviewed design.
- Re-run the full test suite after any changes and update the recorded totals/results.

**Final status: corrections 1-5 are largely implemented, but step 2 remains blocked by the unresolved product decisions and captain-integrity follow-up above. Step 3 may not start in the branch yet. No Supabase application is approved.**

## 12. Second corrections

30 December 2026, by Claude. Answers to the list at the end of section 11.

| Required | State |
|---|---|
| Family crew names | **Product decision recorded:** on deletion of the account that created the family crew, use the neutral name **"Family"**. Preserve the family distinction and do not retain the deleted person's name. Post-creation renaming by an authorised family member is a future feature; the current app does not support it. See [Q](QUESTIONS.md#answers-q-and-r). **Built after this review, by Claude:** one line in `trip_crew_forgets_name` of migration A; `invites.mjs` 11 now asks for "Family" and failed on the rule of before |
| Captain without a key | **Done, in the database.** New check `trip_captain_is_there` at the end of every transaction, for whoever writes, also by hand: an ordinary crew has a captain who is in it, and a new one has to be eligible. `invites.mjs` 3a: nobody made the crew, nobody in it, captain not in it, set to nobody, to a stranger, to another crew, to somebody who asks, to a `member`; the captain back to asking, moved, turned into somebody else; a family crew with a captain or turned into an ordinary one. All refused, nothing changed. Allowed: another captain from the crew, other changes while the captain is a `member` (N), taking somebody out. The tables stay closed: only our functions write |
| Rule for `trip_account_goes` | **Done.** The three ways stand in one function, `trips_of_account`, with the rule beside it and in [the design](DESIGN_INVITES.md#2-migration-a-trip_place_and_captain). `invites.mjs` 3b: an account without a trip, each way alone, all three. A test lists every column that ties an account to a trip and fails when a new one has no decision. `race.mjs`: while somebody holds the trip, the deletion waits and has not touched the crew |
| Accounts that cannot be deleted | **Product direction recorded, implementation still open:** the owner chooses an eligible adult family member as handover recipient; the recipient must accept. If no eligible recipient or no acceptance, block deletion with an explanation. Do not blindly transfer every `created_by` reference. Existing `ON DELETE RESTRICT` constraints remain unchanged pending a separate design for each affected record type. See [R](QUESTIONS.md#answers-q-and-r) |
| All tests again | **Done.** 97 runs: 95 passed, `t27` stopped in both of its runs. Its preparation took a crew out of its family and left it with nobody in it, which the new check refuses and the app never does: deleting a family deletes its crew. The preparation is corrected (`2d8e01a`), nothing in the migrations; `t27` alone then passed on both databases. Together 2889 checks. GitHub runs all of them again after every push |

Changed for it: migration A, `invites.mjs`, `race.mjs`, `rollback.mjs`, `access.mjs`, and `t27`, `t72`, `t76`, `t78`, which wrote a crew and its captain in two steps, as the app never does.

One thing to know before applying: the check looks at what is written from then on. A crew of before in which nobody may be captain would keep an empty one until somebody of it goes. There are no crews in the live database today; the runbook looks again.

**Status after owner decisions and fresh document review (30 December 2026): still not approved for implementation or application.** Q and R are no longer unanswered, but the current code and tests still implement the previous Q behaviour and do not implement the selected-recipient handover in R. The Q deletion test must be changed from "Crew" to "Family". R needs a separate design covering recipient eligibility/acceptance, the family ownership transfer, each restrictive reference (`families.created_by`, `family_invites.created_by`, `route_access`, `route_versions`), audit-history retention/anonymisation, rollback and privacy wording. The current schema does not establish adult eligibility, so do not claim this flow is implementable as specified until that gap is resolved.

The database captain invariant and `trips_of_account` maintenance/test work described above remain the reported state; the recorded suite totals are historical branch claims and were not independently rerun as part of this documentation-only review. The remaining old-data caveat for crews with no eligible captain also remains. Re-run the full suite after implementation and update the totals.

**Step 2 remains blocked from implementation and Supabase application pending the R handover design and the Q/R test updates, followed by a fresh code-and-test review. Step 3 remains blocked.** This review changes no code, migrations or production data.

### After this review

30 December 2026, by Claude.

- **Q is built:** see the first line of the table. After the change `invites` 209, `race` 19, `access` 73 and `rollback` 16 checks pass; all tests run on GitHub after the push.
- **R is not started.** It needs the separate design named above. Nothing in step 2 touches the four old rules.
- **Status: still not approved.**
- **2 January 2027: R is [written](DESIGN_ACCOUNT_HANDOVER.md)** and needs no change in A or B. Everything for a fresh review, with two faults of the order on the live database that were found and are answered by a third file: [INVITES_EVIDENCE.md](INVITES_EVIDENCE.md). A and B are as they were on 30 December. **Status: still not approved.**
