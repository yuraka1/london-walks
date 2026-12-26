-- Tighten route-visit event ownership and restrict session/event updates to mutable fields.
drop policy if exists route_visit_events_insert on public.route_visit_events;
create policy route_visit_events_insert on public.route_visit_events
for insert to authenticated with check (
  exists (
    select 1 from public.route_track_sessions s
    where s.id = route_visit_events.session_id
      and s.route_id = route_visit_events.route_id
      and s.user_id = (select auth.uid())
      and s.ended_at is null
      and can_edit_route(route_visit_events.route_id)
  )
  and (
    route_visit_events.stop_id is null
    or exists (
      select 1 from public.route_stops rs
      where rs.id = route_visit_events.stop_id
        and rs.route_id = route_visit_events.route_id
    )
  )
);

drop policy if exists route_visit_events_update on public.route_visit_events;
create policy route_visit_events_update on public.route_visit_events
for update to authenticated using (
  exists (
    select 1 from public.route_track_sessions s
    where s.id = route_visit_events.session_id
      and s.route_id = route_visit_events.route_id
      and s.user_id = (select auth.uid())
      and can_edit_route(route_visit_events.route_id)
  )
) with check (
  exists (
    select 1 from public.route_track_sessions s
    where s.id = route_visit_events.session_id
      and s.route_id = route_visit_events.route_id
      and s.user_id = (select auth.uid())
      and can_edit_route(route_visit_events.route_id)
  )
  and (
    route_visit_events.stop_id is null
    or exists (
      select 1 from public.route_stops rs
      where rs.id = route_visit_events.stop_id
        and rs.route_id = route_visit_events.route_id
    )
  )
);

-- The app only closes a session and completes a visit; identity and ownership
-- fields must not be mutable through the Data API.
revoke update on public.route_track_sessions from authenticated;
grant update(ended_at) on public.route_track_sessions to authenticated;
revoke update on public.route_visit_events from authenticated;
grant update(departed_at) on public.route_visit_events to authenticated;
