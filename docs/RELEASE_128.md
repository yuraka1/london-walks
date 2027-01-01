# Release 128, 1 January 2027

Ordered by the owner in the chat on 1 January 2027: the security changes, the deletion of the old GPS points, version 128 on `main`, and the new functions. "Decide by what was decided before, but the build has to go out. The Privacy Notice is not final, but we do not announce anything yet."

## What was done, in this order

1. A copy of the tables and functions inside the live database, schema `before_r1`, closed to everybody. Keys and addresses of phones are left out.
2. `nearby-places`, first the strict version of commit 51d57a0.
3. `links_expire`, `least_access`, `search_limit_per_person`.
4. The recorded GPS points of the old test deleted, in the table and in the copy.
5. Version 127 tested against the database of the release: all its page tests pass, so nobody was cut off in between.
6. Fifteen more migrations, each compared with the tested file before it ran. No row of a walk, a family or a link changed.
7. Switches set, `ai-task` deployed, `nearby-places` deployed once more with its switch.
8. `main` moved forward to `develop`.

## Decisions

| | Decision | Why |
|---|---|---|
| 1 | The app opens without an account | Approved before: guests. It only keeps walks on the phone until somebody signs in |
| 2 | AI planner: testers only, in practice mode | Q8 A, Q9.3. There is no key of an AI service in the live project, and a live model needs a limit in writing |
| 3 | The way with ChatGPT: admins only, on from the start for them | Q8 B, Q9.2. Otherwise the owner would get made-up practice plans |
| 4 | Guides: testers only. There are no guides in the live database yet | Q8 C allows controlled testing. The demonstration guides belong to the test project only |
| 5 | Sound: off | Q8 C: first the test on an iPhone |
| 6 | Demo of earnings, sign-in with a made-up name, example days: off | Q8: test project only |
| 7 | Counting and experiments: off | Q12: after the legal review |
| 8 | New invitations to trips stay out. The ones from before work | Their review is not finished |
| 9 | The page for creators, the sound test and the draft of the Privacy Notice are left out of the live site (`_config.yml`) | They have gates of their own: Q2, Q3 |
| 10 | The website stays hidden, and its buttons lead to the test app | Q10: an own yes after the week of looking |
| 11 | Released without a final Privacy Notice of the app | The owner, for this release. **It has to be there before anything is announced** |
| 12 | Only the owner is a tester and an admin | Q9: everybody is added by name |

## Not checked

- An iPhone, with the app of 127 already on it: [what to try](IPHONE_CHECK_127.md).
- A search for a café with the real Google.
- Signing in with Google on the live page after the release.

## Way back

- One function: empty its row in `app_settings`. At once.
- The page: the version before under a higher number. It works with the new database.
- The database: [RUNBOOK.md](RUNBOOK.md). `before_r1` is dropped after 8 January.
