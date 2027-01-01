# Any Walks deployment checklist

## Database

The live database: only the steps in [docs/RUNBOOK.md](../docs/RUNBOOK.md). What follows is for a new, empty project.

1. In this order, as `tests/db.js` does it: `schema.sql`, `family-collaboration.sql`, `fix-family-membership-check.sql`, `fix-route-insert-rls.sql`, `fix-routes-rls-recursion.sql`, the column `route_stops.priority` (`text not null default 'desired'`), then everything in `supabase/migrations/` in filename order. `add-visit-progress.sql` and `fix-route-stops-rls.sql` are older steps that the migrations contain.
2. Do not rerun `supabase/schema.sql` on a database containing live data. It is a destructive bootstrap/reset script.
3. Confirm the following tables have RLS enabled:
   - `route_track_sessions`
   - `route_track_points`
   - `route_visit_events`
   - `route_days`
   - `route_day_stops`
4. Confirm both RPCs exist and are SECURITY INVOKER:
   - `replace_family_route_stops(uuid,jsonb)`
   - `replace_route_day_plan(uuid,jsonb)`
5. Run Supabase Database Advisors / Issues after migrations.

### Numbers of the migrations

Compared on 30 December 2026, reading only: a database built from the files (without the new migrations) and the live one have the same policies and the same functions. Two things differ. Some files do not have the number the live database knows them by. `supabase db push` would take them for new ones, so it must not be used until the files are renamed.

| File | Number in the live database |
| --- | --- |
| `20261229100000_known_places.sql` | 20261229224702 |
| `20261229140000_usual_visit.sql` | 20261229231941 |
| `20261230090000_walk_tickets.sql` | 20261230104818 |
| `20261230120000_crew_people.sql` | 20261230104839 |
| `20261230200000_trip_ends.sql` | 20261230114649 |
| `20261231100000_links_expire.sql` | 20270101034242 |
| `20261231110000_least_access.sql` | 20270101034257 |
| `20261231120000_search_limit_per_person.sql` | 20270101034316 |
| `20261231130000_ai_runs.sql` | 20270101040628 |
| `20270102100000_audio_fragments.sql` | 20270101040632 |
| `20270103100000_guest_planner.sql` | 20270101040636 |
| `20270104100000_ai_tasks.sql` | 20270101040640 |
| `20270105100000_guide_content.sql` | 20270101040644 |
| `20270106100000_guide_profiles.sql` | 20270101040648 |
| `20270107100000_feature_flags.sql` | 20270101040652 |
| `20270108100000_admin_switch.sql` | 20270101040655 |
| `20270109100000_counting.sql` | 20270101040659 |
| `20270110100000_experiments.sql` | 20270101040702 |
| `20270111100000_settings.sql` | 20270101040705 |
| `20270112100000_place_ticket.sql` | 20270101040708 |
| `20270113100000_switch_card.sql` | 20270101040711 |
| `20270114100000_closed_places.sql` | 20270101040714 |
| `20270115100000_audio_download.sql` | 20270101040718 |
| no file | 20261226003048 `multi_day_trip_and_gps_tracking`, applied by hand before the migrations were kept here |

Not applied: `trip_place_and_captain`, `trip_invites`.

And eight rules exist only in the live database, because the migration without a file made its tables first and `p0_p1_reliability` found them there: the lists of allowed words in `route_stops.priority`, `route_day_stops.status`, `route_track_sessions.source`, `route_visit_events.source` and `.confidence`; 30 to 1440 for `route_days.time_budget_minutes`; and in `route_day_stops` one row for a stop and one for a position in a day. A new project would run without them, and the tests do not see them. Suggested: a small migration that adds them where they are missing, and renaming the files, both with the word of the owner.

## Reminders before a walk (`meet-push`)

The function `meet-push` and the job `leave-reminders` share a secret. Set it up in the order given in
`docs/MEET_PUSH_SCHEDULER.md`: the Vault and the function secret first, then the migration `push_scheduler_secret`, then the function.

## Google OAuth configuration

The app redirects back to this exact GitHub Pages URL:

`https://yuraka1.github.io/london-walks/`

In Supabase Dashboard → Authentication → URL Configuration:
- Set the Site URL to `https://yuraka1.github.io/london-walks/`.
- Add `https://yuraka1.github.io/london-walks/` to the Redirect URLs allow-list.

In Google Cloud Console → APIs & Services → Credentials → the OAuth 2.0 Web client:
- Add this exact authorised redirect URI:
  `https://mvszvfehmexshvolvwnk.supabase.co/auth/v1/callback`
- Confirm the OAuth client ID and secret match the Google provider settings in Supabase.

Do not put the Google client secret or any Supabase secret/service-role key in the browser app or repository.

## Manual release smoke test

Run these after the GitHub Pages deployment is complete:

1. Open the app in iOS Safari, sign in with Google, and confirm it returns to the app in an authenticated state.
2. Repeat in Chrome on iOS.
3. Reload the page and confirm the session is restored without another login.
4. Sign out, then sign in again.
5. Open a family route, reorder two stops, save, reload, and confirm the stop IDs and order remain correct.
6. Mark a stop visited, save the route, reload, and confirm actual arrival/departure timestamps remain intact.
7. Start a walk, mark a stop as visited, continue, and finish the walk. The app does not record the way: positions stay on the phone.
8. Save a multi-day plan, reload it, then save a replacement plan. Confirm no partial plan is left if a save fails.
9. Repeat route access using a second family member account and confirm the intended family sharing permissions.
10. Set a reminder for a walk of today and lock the phone. It arrives once.
11. Open a shared walk in a private window: it opens without signing in. Install the app on the home screen, turn the connection off, and open it.

The position is only known while the app is open; a browser app on iOS gets none in the background.
