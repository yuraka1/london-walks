# One branch: audit and plan

For [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md), section A. Looked at on 31 December 2026, reading only. **Nothing was merged, deleted, rewritten or deployed. The steps in section 5 marked “yes needed” wait for the owner.**

## 1. Branches

47 branches on GitHub.

| Branch | Commit | State | What to do |
|---|---|---|---|
| `main` | `9a72719`, 30 December | What is live: GitHub Pages shows this branch | Stays the pointer to what is published |
| **`feature/trial-version`** | `391cac3` when looked at | Has **everything** of `main`: 0 behind, 75 ahead, 168 files, no file of `main` missing | **The one branch for development** |
| `feature/backend-ai-modularisation-plan`, PR 3 | `996c50f` | Completely inside | Close PR 3, keep the branch |
| `feature/creator-marketplace-landing-page`, PR 4 | `64ede76` | 4 commits outside, 3 conflicts. Its page is inside in a newer form that was reviewed since | Do not merge. Close PR 4 |
| `fix/finish-walk-confirm-text`, PR 2 | `ae7bf90` | 1 commit for a line that is no longer in the app | Do not merge. Close PR 2 |
| `hardening/p0-p1-reliability`, PR 1 closed | `9a00eb2` | 25 old commits; what they made is inside in a later form | Nothing |
| `claude/plan-in-place` | `00a4275` | 1 commit, the same change is inside | Nothing |
| `claude/t15-check` | `b3ea7ed` | 2 commits “Temporary”, for finding a fault | Nothing |
| 39 others | | Completely inside | Nothing |

No work was found that would be lost. The local copies have nothing that was not pushed.

## 2. Conflicts

`main` can move forward to the development branch without a merge and without a conflict. Conflicts exist only with PR 4, in `creators/index.html`, `tests/README.md` and `tests/t86.js`; the versions of the development branch are newer and count.

## 3. Differences of settings

One block, `LW_CONFIG` in `assets/js/app/config.js`: address and public key of the Supabase project, names in the store of the phone, and `trial`. `scripts/build_trial.mjs` writes the other block; four more files differ in names only, and the page of the demo is added. `tests/one-code.mjs` counts it line by line and fails when either page knows the other project. The functions take their project from where they run.

`trial` still means only what belongs to a test project: names and passwords in place of Google, example days, no invitations. What is unfinished stands behind [switches](FEATURE_FLAGS.md).

## 4. Migrations

| | |
|---|---|
| Live | 28, up to `push_scheduler_secret` |
| In the branch and not live | 12: `links_expire`, `least_access`, `search_limit_per_person`, `ai_runs`, `trip_place_and_captain`, `trip_invites`, `audio_fragments`, `guest_planner`, `ai_tasks`, `guide_content`, `guide_profiles`, `feature_flags` |
| In the test project | All but the two of invitations and the clock |
| Numbers | Five live ones have another number than their file, and one live one, `multi_day_trip_and_gps_tracking`, has no file. So **never `supabase db push`**: one by one, by [RUNBOOK.md](RUNBOOK.md) |

Bringing branches together changes no database. Two things follow for a release:

- The page of version 128 needs the switches in the database **first**. The other way round people would have neither the planner nor the way with ChatGPT.
- `feature_flags` needs `ai_runs`, `guest_planner`, `ai_tasks`, `audio_fragments`, `guide_content` and `guide_profiles` before it, not the two of invitations. All of them only add; the way back of each is written and tested.

## 5. Plan

| # | Step | Needs |
|---|---|---|
| 1 | All development in `feature/trial-version`; no second line | done |
| 2 | Unfinished functions behind switches, closed on the server | done, in the branch and the test project |
| 3 | A neutral name: a new branch `develop` at the same commit. The old name stays until nobody uses it. History is not touched | **yes needed** |
| 4 | Close PR 2, 3 and 4 with a word on why. The branches stay | **yes needed** |
| 5 | Protect `main`: only by pull request, only with green tests | **yes needed**, the owner sets it in GitHub |
| 6 | Move `main` forward. **That publishes** version 128, the page for creators and the sound test at once. Only as a release, after the migrations, by [RELEASE_READINESS.md](RELEASE_READINESS.md) | **separate yes** |
| 7 | After a quiet month delete branches that are completely inside | **separate yes** |

Afterwards: short branches from `develop`, back into it with green tests. `main` moves only for a release. The test page is built from `develop`.

**Recommended now: 3 and 4.** Both can be undone.

## 6. Risks

| Risk | What is done |
|---|---|
| `main` is moved by accident: everything goes live | Step 5. Until then nobody pushes to `main` |
| Pages for creators and the sound test have no switch, they are files of the site | Take them out of the release or finish their [blockers](CREATOR_DEPLOYMENT.md) first |
| Page before database | Order in [RUNBOOK.md](RUNBOOK.md#main-app-with-ai-on-the-server) |
| A switch forgotten on the server | `flags.mjs` tries each one alone; `access.mjs` lists every function |
| Another session goes on in an old branch | The table above; old branches get no new work |
