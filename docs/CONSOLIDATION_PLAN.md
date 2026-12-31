# One branch: audit and plan

For [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md), section A. Looked at on 31 December 2026, reading only. The owner said yes to steps 3, 4 and 7 on the same day; 3 and 4 are done, **7 is not**: the cloud session may not delete branches. **`develop` is the one branch for development.** Nothing was merged into `main`, rewritten or deployed.

## 1. Branches

47 branches on GitHub.

| Branch | Commit | State | What to do |
|---|---|---|---|
| `main` | `9a72719`, 30 December | What is live: GitHub Pages shows this branch | Stays the pointer to what is published |
| **`feature/trial-version`** | `391cac3` when looked at | Has **everything** of `main`: 0 behind, 75 ahead, 168 files, no file of `main` missing | Goes on as `develop` |
| `feature/backend-ai-modularisation-plan`, PR 3 | `996c50f` | Completely inside | Close PR 3, delete the branch |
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
| 1 | One line of development, no second one | done |
| 2 | Unfinished functions behind switches, closed on the server | done, in the branch and the test project |
| 3 | A neutral name: `develop`, grown from `feature/trial-version` at `6c8da54`. The old name stays for a while and gets no new work. History is not touched | yes of the owner, 31 December |
| 4 | Close PR 2, 3 and 4 without a merge, with a word on why | yes of the owner, 31 December |
| 5 | Protect `main`: only by pull request, only with green tests | **yes needed**, the owner sets it in GitHub |
| 6 | Move `main` forward. **That publishes** version 128, the page for creators and the sound test at once. Only as a release, after the migrations, by [RELEASE_READINESS.md](RELEASE_READINESS.md) | **separate yes** |
| 7 | Delete the 40 old branches that are completely inside: [section 7](#7-branches-to-delete). The five with commits of their own stay for now | yes of the owner, 31 December. **Not done:** GitHub refuses it from the cloud session (403), it has to be done by hand |

Afterwards: short branches from `develop`, back into it with green tests. `main` moves only for a release. The test page is built from `develop`.

Open: 5, 6 and doing 7.

## 6. Risks

| Risk | What is done |
|---|---|
| `main` is moved by accident: everything goes live | Step 5. Until then nobody pushes to `main` |
| Pages for creators and the sound test have no switch, they are files of the site | Take them out of the release or finish their [blockers](CREATOR_DEPLOYMENT.md) first |
| Page before database | Order in [RUNBOOK.md](RUNBOOK.md#main-app-with-ai-on-the-server) |
| A switch forgotten on the server | `flags.mjs` tries each one alone; `access.mjs` lists every function |
| Another session goes on in an old branch | The table above; old branches get no new work |

## 7. Branches to delete

Still there on 31 December. Each is completely inside `develop`, so nothing is lost when it goes. To have one back: `git push origin <commit>:refs/heads/<name>`.

| Branch | Last commit |
|---|---|
| `claude/any-walks-icon` | `87c17aea0bea56dc1e9407895107330e57578e39` |
| `claude/best-start` | `df8e75459b278a0973fd4e682f3845432762355e` |
| `claude/blue-top` | `c9a1e817a7d7b719f75374200aaacf1b45ee5654` |
| `claude/calm-icon` | `f82b67f12503aac2ebdccbe7f6499b8ef59a2034` |
| `claude/chevrons` | `731e69294e17b7763d512e24e46b0186ad51e48b` |
| `claude/crew-finish` | `b2a685876c1e68689b82a983e01f93edbd448d52` |
| `claude/door-to-door` | `4bb7ac354beee0e9ad76329c313e15a96b93f6bc` |
| `claude/even-steps` | `764981b5b5859f6994149aa9292d8cae525f4306` |
| `claude/full-screen` | `aec28096d61e0c5e703586c5f523bf8a7b8f2fd8` |
| `claude/guide-button` | `92968d0ef23329941d68cb136955f770c88951bd` |
| `claude/guide-on-cards` | `9b93fbca2619378ce19bb603866dc991d74fd287` |
| `claude/icon-menu` | `3bef32adf386ac21e1c77864d59c4353f49fff52` |
| `claude/known-places` | `9b9533a99f195d333a32764c471248957f4ee363` |
| `claude/man-moves` | `fab5c0da6979cfd07b400d60cf100263577e8f19` |
| `claude/map-and-notes` | `ee8fb76bdc6d6a64cbb4064105311a3a8ba1557d` |
| `claude/menu-sections` | `300b7b300ca7038416f1a7d2d9a1d37492171b72` |
| `claude/morning-and-map` | `08539c32addda23af6378076283d5db64c722a4b` |
| `claude/my-walks` | `12dedc551487e0364d0625673aedec8fc7457d5f` |
| `claude/near-me` | `247e63fd6265ba0c56abfa2d9f01c5778acfff5d` |
| `claude/new-walk` | `67fd64bf2a208c9888cded90368c23c9fb22e44d` |
| `claude/no-big-gap` | `639f534574c6444ec0d8f202e69edda48237332c` |
| `claude/one-blue` | `b3c2bbf9017e22d46bceddee93cce3a263f76730` |
| `claude/openfreemap-no-google` | `9acaeb2898009f47ec8c8364749aa4f7ccd6479a` |
| `claude/order-in-list` | `6d22a6725e03e7c4d9678b87d313e9b4698d16bb` |
| `claude/pause-walk` | `e899806e8de1e4fb4fa1f54d5b29a78562ebe2c3` |
| `claude/price-check` | `319d6b02fe43cf8a20178fb9314552f57617f964` |
| `claude/shared-guides` | `dba633b6def3ae09eb74767ecdf450095854c32f` |
| `claude/shared-tickets` | `4ba98e601b9f4b2024f08b2eec407eda0e273191` |
| `claude/start-order` | `bbb400913fdca3f4b3c593e107aaea92ee381b65` |
| `claude/sunset-clouds` | `5286a5a6e0b8448e6cc01970184032293e98a861` |
| `claude/swap-menus` | `7a6c1132d82b22b1d0136ba13b9b3cddc84ca5c5` |
| `claude/ticket-codes` | `84cb1fa5de691aa65ee427895fcad7006599688a` |
| `claude/tickets` | `5be796e4fcd6e64b60cef324c48f0f31ec4d5648` |
| `claude/tickets-bought` | `bb73b70a0a0aaba38925d5d4933e07e62a597042` |
| `claude/usual-visit` | `8662f9dd14ac09c417b0cffe147ccddee0047b2f` |
| `claude/views-indoors` | `49f36a9aca7b65e61efbaaa5a79752daf39faebe` |
| `claude/weather-types` | `691f2e8053a744c457e25b4a2567832301c4944f` |
| `claude/what-to-buy` | `547939cef031e70ddeb03f75c8b31f7346f6588a` |
| `feature/backend-ai-modularisation-plan` | `996c50f18b234b5af588321ce461c087bc0fd583` |
| `v81-check` | `23199c41976e0a5722c5a442a4cd501a176ffccc` |
