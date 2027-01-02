# Putting the security changes live

**The first part, Order, was done on 1 January 2027** with the yes of the owner: copy, function, three migrations. Checked there: no row changed, the link that existed opens, nobody holds the spare rights, the 41st search of a person is refused (tried and taken back), the function answers 401 without an account. Still to be seen on a phone: a search for a café. The copy `before_r1` is dropped after a week, not before 8 January. The planner is not part of this: [PLAN_TRIP.md](PLAN_TRIP.md). Each step needs the word of the owner. The steps work with the version of the app that is live now, in this order.

## Order

1. Copy: run [`supabase/backup/before_r1.sql`](../supabase/backup/before_r1.sql). The project is on the free plan, which keeps no backups, so this copy inside the database is the only one.
2. Deploy the function `nearby-places` with both files, `index.ts` and `guard.ts`, `verify_jwt` off, **from commit 51d57a0**: the newer one asks for the switch `places_search` and refuses everybody until `20270112100000_place_ticket.sql` is there. **Before** the migrations: the old one does not know the answer "you" and would say "could not be checked".
3. Apply, one by one: `20261231100000_links_expire.sql`, `20261231110000_least_access.sql`, `20261231120000_search_limit_per_person.sql`. Never with `supabase db push`: the numbers of some older files differ from those in the database, see [the checklist](../supabase/DEPLOYMENT_CHECKLIST.md#numbers-of-the-migrations). Write the new numbers there.
4. Check: open a shared walk, open an invitation, search for a café, open a family walk, save it.
5. The app needs nothing here: version 127 is live since 30 December and works before and after these steps. Old family invitations with `?invite=` still open.

Looked at again on 1 January 2027, reading only: the 91 functions of the live database say the same as those the steps were tested on, seven of them with other ends of lines. 15 tables still have the three rights nobody needs, for guests and for people with an account. Every table has row level security. The steps change no row; links that are there get a year from that day.

After a week, look at Supabase → Edge Functions → nearby-places → Logs for lines "nearby-places": the number in brackets is the one the person saw.

## Way back

- **Function:** deploy the files of the commit before (`git show 99e6f30:supabase/functions/nearby-places/index.ts`). It works with the old and the new database, only "you" reads as "could not be checked".
- **Links:** `update route_shares set expires_at = 'infinity'; update trip_links set expires_at = 'infinity';` brings ended links back at once, only trips that are over stay closed. The columns can stay.
- **Rights:** give back only what is missing, for example `grant select, insert on public.route_track_points to authenticated;`. The policies are still there.
- **A function as it was:** its old text is in `before_r1.old_functions`. When all is well for a week: `drop schema before_r1 cascade;`
- **Limit per person:** run the function `reserve_places_requests` of `20261226150829_places_search_limits.sql` again.
- **Owner stays owner:** there is no reason to go back.

### Invitations, steps 2 and 3

Not approved yet: [INVITES_EVIDENCE.md](INVITES_EVIDENCE.md). Only after the steps above, and only together with the page that has their screens ([how](INVITE_SCREENS.md#where-it-is-now)).

**The live database already has everything up to `20270118`, so the two come last there although their numbers are older. Then `supabase/live/after_invites.sql` belongs to them, forth and back. Without it, closed places would stand in public links.** Shown by `tests/live-order.mjs`.

**Forth:** look at the number of trips, crews and links, reading only. Backup. Apply `20270101100000_trip_place_and_captain.sql`, then `20270101110000_trip_invites.sql`, then `supabase/live/after_invites.sql`, all in one transaction. Look at Database → Advisors. Publish the page. Then with two accounts: invite, open signed out, ask, say yes; invite again, say no.

**Back.** Only all steps together are the way back; the first file alone leaves an app that can neither invite nor join. In the SQL editor, each file as a whole, one directly after the other:

1. `supabase/rollback/20270101_invites.sql`: closes everything new; invitations that were sent open nothing.
2. `supabase/migrations/20261227003900_trips_and_crews.sql`: the functions of before.
3. `supabase/migrations/20261231100000_links_expire.sql`: their newest text, and sharing a walk.
4. `supabase/live/after_invites.sql`, if `20270114100000_closed_places.sql` is there, as on the live database: sharing a walk knows again what is closed. **Do not** take `20270114` or anything newer back for this: that would delete the children and their ideas.
5. The page of before, with a new version number.

Afterwards every function, right, policy, index and trigger of before is as it was (`tests/rollback.mjs`), and the page of before works. What stays: three closed tables, new columns, closed functions, and the triggers for captains and deleted accounts, one of them on `auth.users`. They do no harm. `trip_crews.created_by` may be empty. Requests that wait are still there: the organiser answers them as before. Going forth again: the two migrations once more, and invitations that were sent work again.

### Free audio, step 1

Not approved yet: [AUDIO_STEPS_0_1.md](AUDIO_STEPS_0_1.md). First on a test project, with a real file. **Forth:** `20270102100000_audio_fragments.sql`; look that the bucket `audio` is there and not public; signed out, and with a file that is not published, an address must be refused; then the page of version 128. **Back:** `supabase/rollback/20270102_audio.sql`; the page may stay.

### Main app with AI on the server

**Steps 1, 2, 4 and 7 were done on 1 January 2027** with the yes of the owner: [RELEASE_128.md](RELEASE_128.md). Steps 3, 5 and 6, a real AI service, wait for a key and a limit. The functions were deployed as one line that takes in the file of this repository at a fixed commit.

**Forth,** each step with a yes:

1. Backup.
2. One by one: `20261231130000_ai_runs.sql`, `20270103100000_guest_planner.sql`, `20270104100000_ai_tasks.sql`, `20270102100000_audio_fragments.sql` if it is not there, `20270105100000_guide_content.sql`, `20270106100000_guide_profiles.sql`, `20270107100000_feature_flags.sql`, `20270108100000_admin_switch.sql`, `20270109100000_counting.sql`, `20270110100000_experiments.sql`, `20270111100000_settings.sql`, `20270112100000_place_ticket.sql`, `20270113100000_switch_card.sql`, `20270114100000_closed_places.sql` ([what it does](CLOSED_CONTENT.md)), `20270115100000_audio_download.sql`, `20270116100000_child_links.sql` ([what it does](CHILD_LINKS.md)). Then what is new is off, and `places_search` and `together` are on, as people have them. **Before the page goes out** set the [switches](FEATURE_FLAGS.md#values): `ai_planner` for those who shall plan. `legacy_manual_ai` opens only for admins (Q9), so without `ai_planner` people have no way to make a plan. Invitations are not needed for it; when they come later, run `20270111100000_settings.sql`, `20270112100000_place_ticket.sql` and `20270113100000_switch_card.sql` once more, so that the switch `together` closes their tables too, and `20270114100000_closed_places.sql` and `20270115100000_audio_download.sql` once more, because the invitations bring a `share_route` that does not know what is closed. Never `supabase/trial/`: that is demonstration.
3. Secrets: `GROQ_API_KEY`, `OPENROUTER_API_KEY`. **Not yet** `AI_PROVIDER`.
4. Deploy `nearby-places` and `ai-task` from the commit of the release, `verify_jwt` off. Call it with `{"task":"pass"}`: the answer has to say `practice: true`.
5. Limits in `planner_settings`, as decided.
6. `AI_PROVIDER=live`. Call it again: `practice` is gone.
7. The page with its new version number. Look at a guest's plan, a change, saving, an old walk, on an iPhone.

**Back,** the smallest that helps:

- One function makes trouble: its [switch](FEATURE_FLAGS.md#where-they-are) to empty. At once, without a new version.
- AI makes trouble: take `AI_PROVIDER` away (practice answers, marked as such), or put the limit `all_day` to 0 (nobody can ask), or empty `ai_planner`.
- The page: publish the version before with a **higher** version number. Walks and answers of the form stay; the old page does not read them.
- **Any of the ways back below: first `supabase/rollback/20270118_admin_page.sql` and `supabase/rollback/20270117_story_ages.sql` where they are, then `supabase/rollback/20270116_child_links.sql` (it deletes the children and their ideas; to only stop it, empty the switch `child_links`), then `supabase/rollback/20270114_closed_places.sql` (it refuses while somebody has access to closed work), `20270112_place_ticket.sql`, `20270111_settings.sql` and `20270107_feature_flags.sql`.** They refuse without it.
- Tours: `supabase/rollback/20270106_guide_profiles.sql`, `20270105_guide_content.sql`, then `20270102100000_audio_fragments.sql` again. The tables stay, closed. The planner works without them and says nothing of stories.
- Tasks and guests: `20270104_ai_tasks.sql`, then `20270103_guest_planner.sql` in `supabase/rollback/`, as written at their top. Saved walks stay.

## Only the owner of the project can check

- **Sign-in with a password.** Supabase → Authentication → Sign In / Providers. The app offers only Google. If *Email* is on, turn it off: then nobody can make an account with a password, and leaked-password protection has nothing to protect. The protection itself needs the Pro plan. Turning Email off does not change anything for people who sign in with Google.
- **Addresses after signing in.** Authentication → URL Configuration: only the address of the app, no `*`.
- **The Google Maps key.** Google Cloud → Credentials: the key may use *Places API (New)* only. A limit by web page would break it, because the request comes from Supabase.
- **Logs.** Neither tokens nor places are written by our functions. How long Supabase keeps its own logs depends on the plan.

## Moving pg_net out of public

The warning is about where the extension is registered. Its functions are in the schema `net`, and the API shows only `public` and `graphql_public`, so there is no way in. The extension cannot be moved, only removed and added again; requests that wait at that moment are lost, and one reminder can come a minute late.

1. Pause the clock: `select cron.alter_job(jobid, active := false) from cron.job where jobname = 'leave-reminders';`
2. `drop extension pg_net; create extension pg_net with schema extensions;` If Supabase says that something depends on it, stop: do not add `cascade`.
3. Turn the clock on with `active := true`, set a reminder for the next minutes on a phone, and look at `select status, return_message from cron.job_run_details order by start_time desc limit 3;`

Way back: the same with `create extension pg_net;`. Worth doing together with other work on the database, not on its own.

## Settings of the functions

| Name | For | Where |
|---|---|---|
| `GOOGLE_MAPS_API_KEY` | `nearby-places` | Edge Functions → Secrets, is there |
| `APP_ORIGINS` | `nearby-places`, `plan-trip`: more pages of the app, `https://` with commas. Empty: only the page on GitHub | not needed yet. `meet-push` does not read it: its page stands in `index.ts` and has to be changed there when the app moves |
| `MEET_PUSH_SCHEDULER_SECRET` | `meet-push` | Secrets and Vault, is there |
| `GROQ_API_KEY`, `OPENROUTER_API_KEY` | `plan-trip` | only in the test project; [TRIAL.md](TRIAL.md) |

A value never goes into a file, a chat or a ticket.
