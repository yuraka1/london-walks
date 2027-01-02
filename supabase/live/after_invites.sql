-- For a database that already has the migrations up to 20270117, as the live one has. Not a migration, not applied anywhere. docs/INVITES_EVIDENCE.md
-- The two migrations of the invitations carry a number of before, so there they come last, and last means: their text of two functions wins.
-- It does not know what is closed (20270114100000_closed_places.sql), so closed places would stand in links for everybody. This file brings the
-- text of closed_places back, word for word, and the switch "together" to the two new tables.
-- Run it directly after the two migrations, in the same transaction, and again as the last step of the way back. Twice does no harm.
alter table public.route_shares add column if not exists shown_name text check (char_length(shown_name) between 1 and 60);
drop function if exists public.share_route(uuid, uuid[], text);
create or replace function public.share_route(p_route_id uuid, p_stop_ids uuid[], p_note text default '', p_name text default null)
returns text language plpgsql security definer set search_path = 'public' as $$
declare v_stops jsonb; v_out boolean; v_token text; v_name text := nullif(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then raise exception 'You are not allowed to share this walk'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'The message is too long'; end if;
  if char_length(v_name) > 60 then raise exception 'The name is too long'; end if;
  select jsonb_agg(jsonb_build_object('name', s.name, 'address', s.address, 'lat', s.latitude, 'lon', s.longitude, 'minutes', s.visit_minutes) order by s.position) filter (where public.guide_stop_open(null, s.guide_place)),
    coalesce(bool_or(not public.guide_stop_open(null, s.guide_place)), false)
  into v_stops, v_out from public.route_stops s where s.route_id = p_route_id and s.id = any(p_stop_ids);
  if v_stops is null and v_out then raise exception 'These places are only for people who have access to them, so they cannot be in a link'; end if;
  if v_stops is null then raise exception 'Choose at least one place'; end if;
  insert into public.route_shares(route_id, content, created_by, shown_name, left_out)
  select r.id, jsonb_build_object('title', public.guide_link_title(auth.uid(), r.title, r.city), 'city', coalesce(r.city, ''), 'note', trim(coalesce(p_note, '')), 'stops', v_stops), auth.uid(), v_name, v_out
  from public.routes r where r.id = p_route_id
  on conflict (route_id) do update set content = excluded.content, shown_name = excluded.shown_name, created_by = excluded.created_by, left_out = excluded.left_out, updated_at = now(),
    -- A year from when the link was made, not from the last change. One that has ended does not come back: the walk gets a new one.
    expires_at = case when route_shares.expires_at > now() then route_shares.expires_at else excluded.expires_at end,
    token = case when route_shares.expires_at > now() then route_shares.token else excluded.token end
  returning token into v_token;
  return v_token;
end;
$$;
-- A link whose places have all been closed opens like one that is turned off.
create or replace function public.open_shared_walk(p_token text)
returns jsonb language sql stable security definer set search_path = 'public' as $$
  select s.content || case when s.shown_name is null then '{}'::jsonb else jsonb_build_object('by', s.shown_name) end from public.route_shares s
  join public.routes r on r.id = s.route_id and r.deleted_at is null
  where char_length(p_token) = 32 and s.token = p_token and s.expires_at > now() and not (s.left_out and s.content->'stops' = '[]'::jsonb);
$$;
revoke execute on function public.share_route(uuid, uuid[], text, text) from public, anon;
grant execute on function public.share_route(uuid, uuid[], text, text) to authenticated;
revoke execute on function public.open_shared_walk(text) from public;
grant execute on function public.open_shared_walk(text) to anon, authenticated;
do $$
declare v text;
begin
  if to_regprocedure('public.together_door()') is null then return; end if;
  foreach v in array array['trip_invites', 'trip_requests'] loop
    if to_regclass('public.' || v) is not null then execute format('create or replace trigger together_door before insert on public.%I for each row execute function public.together_door()', v); end if;
  end loop;
end;
$$;
