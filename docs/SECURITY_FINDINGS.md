# Security findings: what was checked and what was done

Continues [SECURITY_REVIEW_2026-12-30.md](SECURITY_REVIEW_2026-12-30.md). Every function, policy and grant in `supabase/` was read and compared with the live database on 30 December 2026: the functions are the same, seven of them differ only in line endings. This is a review with tests, not a penetration test and not a certificate.

**On 1 January 2027 the owner said yes and the changes went live** ([RUNBOOK.md](RUNBOOK.md)): links end, N1 to N4, and the strict search. Where the table says "No" under Live, that was the state of 30 December.

"Live" was looked up again, reading only, on the afternoon of 30 December 2026: only S1 had changed there. The advisor of Supabase now counts 82 functions with the rights of the owner (67 callable after signing in, 2 without), 38 tables, 19 of them without policies.

## Findings

| | Finding | Result | What was done | Live |
|---|---|---|---|---|
| S1 | Anybody could start the reminders of `meet-push` | Confirmed | Only the clock with its secret, strict requests, 1 KB at most. `tests/push-auth.mjs` | Yes |
| S2 | Tokens of links are weak | Not confirmed: 16 bytes from pgcrypto = 128 bits, unique | Test keeps it so | – |
| S2 | Links cannot be turned off | Not confirmed: a walk link is deleted, a trip link is replaced | Tests | – |
| S2 | Links never end | Confirmed | A walk link ends a year after the last update, an invitation when the trip is over or after a year | No |
| S2 | Too much is told without an account | Confirmed, small: `needs_ok` | Only title, days and who invites | No |
| S2 | No limit on wrong tokens | Confirmed, accepted: see "Left open" | – | – |
| S2 | Tokens reach servers or logs | Walk and trip: no, they stand after `#` and go in the body of a POST. Family invitation: yes, it stood after `?` | Family link now after `#`, taken out of the address at once; old links still work | No |
| S3 | `verify_jwt=false` | Confirmed, on purpose: both functions ask Supabase Auth themselves, and the clock has no session | Tests for no session, an old one and an Auth that does not answer | – |
| S4 | Tables without policies | By design: no role of the API has any right on them, only functions reach them | Matrix below, checked by a test | – |
| S5 | Functions with the rights of the owner | All have a fixed search path, no SQL built from text, and check `auth.uid()` | One error found, see N1. Every callable function is called by a stranger in the test | – |
| S6 | Leaked-password protection is off | Confirmed, does not matter while there are no passwords: the app has only Google | Needs the owner, see the runbook | – |
| S7 | `nearby-places` | Confirmed | Body 8 KB at most, strict points, list of kinds, 6 s / 12 s time limits, plain errors with a number, limit per person, list of pages | No |
| S8 | Private key of Web Push | Not reachable: no grant on `push_keys`, no function returns it | Test | – |
| S9 | `pg_net` in `public` | Confirmed, no risk by itself: its functions are in `net`, which the API does not show | Steps in the runbook, not a migration | – |
| N1 | **New.** An invitation could make the owner of a family a member, and leave the family without an owner | Confirmed | The owner always stays owner | No |
| N2 | **New.** `anon` and `authenticated` hold TRUNCATE, TRIGGER, REFERENCES on tables | Confirmed, not reachable through the API | Taken away, also for new tables | No |
| N3 | **New.** Five tables the app no longer uses are open, among them recorded GPS points | Confirmed. Only the family could read them; with a route set to "public", anybody signed in could | Closed. The rows stay | No |
| N4 | **New.** One person can use up the Google searches of everybody for a day | Confirmed | 40 a day for one person | No |
| – | Keys in the repository | None found in all 323 commits and in the page | – | – |

Tests: `tests/access.mjs` (rights, strangers, members, friends, links, limits), `tests/nearby.mjs`, `tests/push-auth.mjs`, and `t3`, `t26` for the links in the app. The access test was run against copies with one protection taken out at a time, and it failed each time.

## Who may do what

"Own family" always means through a policy or a check of `auth.uid()`. Without signing in no table can be touched. The server functions use the service role for `push_keys`, `push_devices` and the reminders only.

| Tables | Signed in, directly | Through functions |
|---|---|---|
| `families`, `family_members` | read own family | create, invite, remove: owner and admin; nobody removes the owner |
| `family_invites` | owner and admin read | create, cancel; accept only with the invited address, once, 7 days |
| `profiles` | read self and own family | own name |
| `routes`, `route_stops`, `route_days`, `route_day_stops` | read: family. Change: who may edit the walk | save, delete |
| `route_guides`, `route_shares` | read: family; editor deletes a link | save, share |
| `route_suggestions`, `family_ideas`, `family_idea_votes` | read: family. Add and vote as oneself | – |
| `route_access` | read: who sees the walk. Change: its owner | – |
| `trips`, `trip_crews`, `trip_people`, `trip_links`, `trip_stops`, `trip_wishes`, `trip_wish_votes`, `trip_away`, `trip_ends`, `trip_guides` | nothing | the crew sees the common plan and its own things; the organiser changes the plan |
| `meets`, `meet_answers`, `walk_tickets` | nothing | who is asked, who may see the ticket |
| `push_devices`, `leave_reminders` | nothing | own only |
| `places`, `place_guides` | nothing | shared knowledge without names; anybody signed in reads and adds |
| `places_usage`, `places_usage_people`, `push_keys` | nothing | the limit only answers yes or no |
| `route_track_points`, `route_track_sessions`, `route_visit_events`, `route_versions`, `itinerary_proposals` | nothing | not used |

The exact list of rights stands in `tests/access.mjs`. A new table, a wider right or a new function open to everybody makes the test fail until it is written there.

## Left open

- **Wrong tokens are not counted yet.** Guessing one of 2^128 is not possible at any speed; the limit is against load and for noticing abuse. It is decided now ([question 1](QUESTIONS.md), point 8). An earlier text here said that a limit per address needs a domain of our own. That was wrong: a function of the database can see the address the request came from. Before relying on it, it has to be checked on the live project that a sender cannot choose that address.
- **Built in the branch, not live** ([review](REVIEW_STEP2.md)), except the counting: invitations become single-use, are stored only as a fingerprint and always need the organiser; wrong tokens are counted. Until then a link to a trip works for many people, as described here. Design: [DESIGN_INVITES.md](DESIGN_INVITES.md).
- **Tokens of links are kept as they are, not as a fingerprint**, unlike those of family invitations: the app shows the same link again to the person who shared it. Nobody but the family or the crew can read them; whoever has a copy of the database has the walks themselves anyway.
- **Guests are not in this review.** It takes for granted that everybody who is signed in has a Google account. Anonymous accounts of Supabase have the same role `authenticated` and would get every right in the table above: see the proposal in [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md#proposal-for-the-technical-design).
- **Shared knowledge can be spoiled.** One signed-in person can say "this guide is wrong" three times and hide a guide, or add many places. To stop that, the database would have to keep who said what. A decision for the owner.
- **Who has a link can pass it on.** That is what links are for; turning it off is the answer.
- The address of a device for messages can be claimed by whoever knows it. Only the phone itself does.
- The recorded GPS points of an old test were deleted on 1 January 2027, as the owner asked. Also in the closed copy `before_r1`.
