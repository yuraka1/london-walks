-- Way back from 20270101110000_trip_invites.sql and 20270101100000_trip_place_and_captain.sql. The steps are in docs/RUNBOOK.md.
-- Nothing is deleted: tables, columns, captains and the rules about who follows stay, and do no harm to the functions of before.
-- 1. This file. 2. migrations/20261227003900_trips_and_crews.sql. 3. migrations/20261231100000_links_expire.sql. 4. The page of before.

-- The new ways are closed, so tokens that were already sent open nothing.
revoke execute on function public.open_invite(text), public.ask_to_join(text, boolean, text), public.make_invites(uuid, text, jsonb), public.my_trip_invites(uuid), public.revoke_invite(uuid),
  public.revoke_trip_invites(uuid), public.my_requests(), public.hide_request(uuid), public.new_share_link(uuid), public.set_can_invite(uuid, uuid, boolean),
  public.confirm_invite_delegates(uuid), public.set_trip_place(uuid, text, text), public.set_trip_preview(uuid, boolean, boolean) from public, anon, authenticated;

-- The function with three parameters comes back with its rights; step 3 gives it its text.
drop function if exists public.share_route(uuid, uuid[], text, text);
create or replace function public.share_route(p_route_id uuid, p_stop_ids uuid[], p_note text default ''::text)
returns text language plpgsql security definer set search_path = public as $$ begin raise exception 'Step 3 of the way back is missing'; end; $$;
revoke execute on function public.share_route(uuid, uuid[], text) from public, anon;
grant execute on function public.share_route(uuid, uuid[], text) to authenticated;

-- Crews made since then had no link of the old kind.
insert into public.trip_links(crew_id) select id from public.trip_crews where status = 'in' on conflict do nothing;
