# Any Walks deployment checklist

## Database

1. Apply the SQL migrations in `supabase/migrations/` in filename order.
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
7. Start a walk, record a GPS point, check in at a stop, continue, and finish the walk.
8. Save a multi-day plan, reload it, then save a replacement plan. Confirm no partial plan is left if a save fails.
9. Repeat route access using a second family member account and confirm the intended family sharing permissions.

GPS collection on iOS is foreground-oriented. Keep the app open during a walk; background/screen-off tracking is not guaranteed by a browser PWA.
