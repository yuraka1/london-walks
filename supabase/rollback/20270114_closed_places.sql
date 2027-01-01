-- The way back from 20270114100000_closed_places.sql. The first of the way back. For the case that saving, sharing or reading of walks and tours breaks.
-- It brings back the functions and rules of before, and with them the leaks S1, S2 and S7: closed stops in links, walks and plans, and what a tour tells of them.
-- So first take back (revoked_at) or withdraw what is not for everybody, or turn guide_discovery off in app_settings.
-- What stays on purpose: the history, who gave access and who took it back, the rule that published work is changed only with a word, "unset" as the
-- default, guide_may and audio_open (without them access that was taken back would work again), the rule of the sound files, and the links that lost their closed stops.
-- To go forth again: migrations/20270114100000_closed_places.sql and 20270115100000_audio_download.sql once more.
begin;
do $$
begin
  if exists (select 1 from public.guide_access a where a.revoked_at is null and (a.ends_at is null or a.ends_at > now())) then raise exception 'There is access that is not taken back. Take it back first: its places would show in links and plans'; end if;
end;
$$;
drop policy if exists route_stops_select_route_viewer on public.route_stops;
create policy route_stops_select_route_viewer on public.route_stops for select using (public.can_view_route(route_id));
drop policy if exists route_stops_update_route_editor on public.route_stops;
create policy route_stops_update_route_editor on public.route_stops for update using (public.can_edit_route(route_id)) with check (public.can_edit_route(route_id));
drop policy if exists route_stops_delete_route_editor on public.route_stops;
create policy route_stops_delete_route_editor on public.route_stops for delete using (public.can_edit_route(route_id));
drop policy if exists route_day_stops_select on public.route_day_stops;
create policy route_day_stops_select on public.route_day_stops for select to authenticated using (exists (select 1 from public.route_days d where d.id = day_id and public.can_view_route(d.route_id)));
drop policy if exists route_guides_select on public.route_guides;
create policy route_guides_select on public.route_guides for select to authenticated using (public.can_view_route(route_id));
drop trigger if exists stop_marked on public.route_stops;
drop trigger if exists stop_marked on public.trip_stops;
drop trigger if exists route_guide_marked on public.route_guides;
drop trigger if exists guide_place_marks on public.guide_places;
drop trigger if exists route_plan_opened on public.route_plans;
drop trigger if exists route_suggestion_opened on public.route_suggestions;
create or replace function public.guide_piece_inside(p_user uuid, p_content uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select jsonb_build_object('id', c.id, 'kind', c.kind, 'title', case when m.may or c.visibility = 'premium' then c.title else '' end, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'lang', c.lang, 'audience', c.audience, 'topic', c.topic, 'heard', c.heard,
      'seconds', case when c.kind = 'audio' then v.seconds else c.seconds end, 'visibility', c.visibility, 'locked', not m.may)
    || case when m.may and c.kind = 'story' then jsonb_build_object('body', c.body) else '{}'::jsonb end
    || case when m.may and c.kind = 'audio' then jsonb_build_object('audio', c.audio_id, 'version', v.id, 'file', v.file) else '{}'::jsonb end
  from public.guide_content c join public.creator_terms t on t.id = c.terms_id join public.creators k on k.id = t.creator_id
    left join lateral (select x.* from public.audio_versions x where x.fragment_id = c.audio_id and x.published_at <= now() order by x.number desc limit 1) v on true,
    lateral (select public.guide_may(p_user, c.visibility, null, c.id, null) may) m
  where c.id = p_content and c.published_at <= now() and c.withdrawn_at is null and (c.kind = 'story' or v.id is not null and v.withdrawn_at is null);
$$;
create or replace function public.guide_card_inside(p_user uuid, p_tour uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'about', t.about, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'city', t.city, 'lang', t.lang, 'visibility', t.visibility, 'locked', not m.may,
      'places', (select count(distinct p.place_id) from public.guide_tour_parts p where p.tour_id = t.id) , 'items', (select count(*) from public.guide_tour_parts p where p.tour_id = t.id),
      'visitMinutes', (select coalesce(sum(x.visit), 0) from (select distinct on (q.place_id) coalesce(q.visit_minutes, h.visit_minutes) visit from public.guide_tour_parts q join public.guide_places h on h.id = q.place_id where q.tour_id = t.id order by q.place_id, q.visit_minutes nulls last) x),
      'contentSeconds', (select coalesce(sum(c.seconds), 0) from public.guide_content c where c.withdrawn_at is null and c.published_at <= now() and c.id in (select q.content_id from public.guide_tour_parts q where q.tour_id = t.id)),
      'with', (select coalesce(jsonb_agg(distinct o.name order by o.name), '[]'::jsonb) from public.guide_tour_parts q
        left join public.guide_content c on c.id = q.content_id left join public.guide_recommendations r on r.id = q.rec_id left join public.guide_tours i on i.id = q.inner_tour
        join public.creator_terms e2 on e2.id = coalesce(c.terms_id, r.terms_id, i.terms_id) join public.creators o on o.id = e2.creator_id where q.tour_id = t.id and o.id <> k.id))
    from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id, lateral (select public.guide_may(p_user, t.visibility, t.id, null, null) may) m
    where t.id = p_tour and t.published_at <= now() and t.withdrawn_at is null and (m.may or t.visibility = 'premium') and exists (select 1 from public.guide_tour_parts p where p.tour_id = t.id);
$$;
create or replace function public.guide_works_near(p_user uuid, p_kinds text[], p_city text, p_lat double precision, p_lon double precision)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select coalesce(jsonb_agg(x.card order by (x.card->>'locked')::boolean, x.card->>'title', x.card->>'id'), '[]'::jsonb) from (
    select public.guide_card(p_user, t.id) card from public.guide_tours t
      left join lateral (select avg(g.lat) lat, avg(g.lon) lon from public.guide_tour_parts p join public.guide_places g on g.id = p.place_id where p.tour_id = t.id) u on true
      where t.kind = any(p_kinds) and t.published_at <= now() and t.withdrawn_at is null and (char_length(btrim(p_city)) >= 2 and strpos(lower(p_city), lower(t.city)) > 0
        or p_lat is not null and p_lon is not null and abs(u.lat - p_lat) < 0.3 and abs(u.lon - p_lon) * cos(radians(p_lat)) < 0.3)) x
    where x.card is not null;
$$;
create or replace function public.guide_tour_for_inside(p_user uuid, p_tour uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'about', t.about, 'by', k.name, 'byId', public.guide_open_profile(k.id), 'city', t.city, 'lang', t.lang, 'visibility', t.visibility, 'parts', (
      select coalesce(jsonb_agg(jsonb_build_object('n', p.n, 'needed', p.needed, 'visit', coalesce(p.visit_minutes, g.visit_minutes), 'place',
          case when g.published_at <= now() and g.withdrawn_at is null and public.guide_may(p_user, g.visibility, null, null, g.id) then
            jsonb_build_object('id', g.id, 'name', g.name, 'address', g.address, 'lat', g.lat, 'lon', g.lon, 'kind', g.kind, 'indoors', g.indoors, 'about', g.about, 'hours', g.hours, 'osm', g.osm) end,
          'content', public.guide_piece(p_user, p.content_id))
          || case when p.inner_tour is not null then jsonb_build_object('tour', public.guide_card(p_user, p.inner_tour)) when p.rec_id is not null then jsonb_build_object('recommendation', public.guide_rec(p_user, p.rec_id)) else '{}'::jsonb end
        order by p.n), '[]'::jsonb)
      from public.guide_tour_parts p left join public.guide_places g on g.id = p.place_id where p.tour_id = t.id))
  from public.guide_tours t join public.creator_terms e on e.id = t.terms_id join public.creators k on k.id = e.creator_id
  where t.id = p_tour and t.published_at <= now() and t.withdrawn_at is null and public.guide_may(p_user, t.visibility, t.id, null, null);
$$;
create or replace function public.guide_profile_inside(p_creator uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  with me as (select auth.uid() id), k as (select c.* from public.creators c where c.id = p_creator and c.published_at <= now()),
  works as (select t.kind, t.title, t.id, public.guide_card(me.id, t.id) card from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_tours t on t.terms_id = e.id),
  others as (select distinct t.id, t.title, public.guide_card(me.id, t.id) card from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_tour_parts p on
        p.content_id in (select c.id from public.guide_content c where c.terms_id = e.id) or p.rec_id in (select r.id from public.guide_recommendations r where r.terms_id = e.id) or p.inner_tour in (select i.id from public.guide_tours i where i.terms_id = e.id)
      join public.guide_tours t on t.id = p.tour_id join public.creator_terms o on o.id = t.terms_id where o.creator_id <> k.id),
  stories as (select c.id, c.topic, g.name place, public.guide_piece(me.id, c.id) - 'body' - 'file' - 'version' - 'by' - 'byId' piece, public.guide_may(me.id, g.visibility, null, null, g.id) may_place,
        (select coalesce(jsonb_agg(distinct w.card->>'title'), '[]'::jsonb) from public.guide_tour_parts p, lateral (select public.guide_card(me.id, p.tour_id) card) w where p.content_id = c.id and w.card is not null) held
      from me, k join public.creator_terms e on e.creator_id = k.id join public.guide_content c on c.terms_id = e.id join public.guide_places g on g.id = c.place_id),
  told as (select s.* from stories s where s.piece is not null and not ((s.piece->>'locked')::boolean and s.piece->>'visibility' = 'exclusive')),
  recs as (select r.sort, r.title, r.id, public.guide_rec(me.id, r.id) rec from me, k join public.guide_recommendations r on r.creator_id = k.id)
  select jsonb_build_object('id', k.id, 'name', k.name, 'about', k.about, 'goodAt', k.good_at, 'regions', k.regions, 'langs', k.langs,
      'topics', (select coalesce(jsonb_agg(distinct s.topic), '[]'::jsonb) from told s),
      'works', (select coalesce(jsonb_agg(w.card order by array_position(array['tour', 'route', 'series', 'list'], w.kind), w.title, w.id), '[]'::jsonb) from works w where w.card is not null),
      'others', (select coalesce(jsonb_agg(o.card order by o.title, o.id), '[]'::jsonb) from others o where o.card is not null),
      'stories', (select coalesce(jsonb_agg(s.piece || jsonb_build_object('place', case when s.may_place then s.place end, 'within', s.held) order by s.place, s.piece->>'title', s.id), '[]'::jsonb) from told s),
      'recommendations', (select coalesce(jsonb_agg(r.rec order by r.sort, r.title, r.id), '[]'::jsonb) from recs r where r.rec is not null))
    from k;
$$;
create or replace function public.share_route(p_route_id uuid, p_stop_ids uuid[], p_note text DEFAULT ''::text, p_name text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_stops jsonb; v_token text; v_name text := nullif(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then raise exception 'You are not allowed to share this walk'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'The message is too long'; end if;
  if char_length(v_name) > 60 then raise exception 'The name is too long'; end if;
  select jsonb_agg(jsonb_build_object('name', s.name, 'address', s.address, 'lat', s.latitude, 'lon', s.longitude, 'minutes', s.visit_minutes) order by s.position)
  into v_stops from public.route_stops s where s.route_id = p_route_id and s.id = any(p_stop_ids);
  if v_stops is null then raise exception 'Choose at least one place'; end if;
  insert into public.route_shares(route_id, content, created_by, shown_name)
  select r.id, jsonb_build_object('title', r.title, 'city', coalesce(r.city, ''), 'note', trim(coalesce(p_note, '')), 'stops', v_stops), auth.uid(), v_name
  from public.routes r where r.id = p_route_id
  on conflict (route_id) do update set content = excluded.content, shown_name = excluded.shown_name, created_by = excluded.created_by, updated_at = now(),
    -- A year from when the link was made, not from the last change. One that has ended does not come back: the walk gets a new one.
    expires_at = case when route_shares.expires_at > now() then route_shares.expires_at else excluded.expires_at end,
    token = case when route_shares.expires_at > now() then route_shares.token else excluded.token end
  returning token into v_token;
  return v_token;
end;
$$;
create or replace function public.open_shared_walk(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select s.content || case when s.shown_name is null then '{}'::jsonb else jsonb_build_object('by', s.shown_name) end from public.route_shares s
  join public.routes r on r.id = s.route_id and r.deleted_at is null
  where char_length(p_token) = 32 and s.token = p_token and s.expires_at > now();
$$;
create or replace function public.replace_family_route_stops(p_route_id uuid, p_stops jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $$
declare
  v_count integer := 0;
  s record;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then
    raise exception 'You are not allowed to edit this route';
  end if;
  if p_stops is null or jsonb_typeof(p_stops) <> 'array' then
    raise exception 'Stops must be supplied as a JSON array';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_stops) as x(id uuid)
    where x.id is not null group by x.id having count(*) > 1
  ) then raise exception 'Duplicate stop identifiers were supplied'; end if;

  delete from public.route_stops rs
  where rs.route_id = p_route_id
    and not exists (
      select 1 from jsonb_to_recordset(p_stops) as x(id uuid) where x.id = rs.id
    );
  update public.route_stops set position = position + 1000000 where route_id = p_route_id;

  for s in
    select * from jsonb_to_recordset(p_stops) as x(
      id uuid, position integer, name text, address text,
      latitude double precision, longitude double precision,
      arrival_time time, visit_minutes integer, opening_hours text,
      hours_source text, notes text, visited boolean,
      actual_arrival_at timestamptz, actual_departure_at timestamptz,
      skip_status text, time_fixed boolean, late_ok_minutes integer
    ) order by position
  loop
    if s.position is null or s.position < 0 or coalesce(trim(s.name),'') = '' or coalesce(trim(s.address),'') = '' then
      raise exception 'Each stop requires a valid position, name and address';
    end if;
    if s.id is null then
      insert into public.route_stops(route_id,position,name,address,latitude,longitude,arrival_time,visit_minutes,opening_hours,hours_source,notes,visited,actual_arrival_at,actual_departure_at,skip_status,time_fixed,late_ok_minutes)
      values (p_route_id,s.position,trim(s.name),trim(s.address),s.latitude,s.longitude,s.arrival_time,s.visit_minutes,s.opening_hours,s.hours_source,s.notes,coalesce(s.visited,false),s.actual_arrival_at,s.actual_departure_at,
        case when coalesce(s.visited,false) then null else nullif(s.skip_status,'') end,
        coalesce(s.time_fixed,false),s.late_ok_minutes);
    else
      update public.route_stops set
        position=s.position,name=trim(s.name),address=trim(s.address),
        latitude=s.latitude,longitude=s.longitude,arrival_time=s.arrival_time,
        visit_minutes=s.visit_minutes,opening_hours=s.opening_hours,
        hours_source=s.hours_source,notes=s.notes,visited=coalesce(s.visited,visited),
        actual_arrival_at=coalesce(s.actual_arrival_at,actual_arrival_at),
        actual_departure_at=coalesce(s.actual_departure_at,actual_departure_at),
        -- '' puts the stop back in the route; a missing value (older app) changes nothing.
        skip_status=case when coalesce(s.visited,visited) then null when s.skip_status is null then skip_status else nullif(s.skip_status,'') end,
        -- An older app does not send these, so its saves keep them.
        time_fixed=coalesce(s.time_fixed,time_fixed),late_ok_minutes=coalesce(s.late_ok_minutes,late_ok_minutes)
      where id=s.id and route_id=p_route_id;
      if not found then raise exception 'Stop % does not belong to this route',s.id; end if;
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
create or replace function public.replace_route_day_plan(p_route_id uuid, p_days jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $$
declare
  d jsonb;
  v_day_id uuid;
  s jsonb;
  v_stop_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then
    raise exception 'You are not allowed to edit this route';
  end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' then
    raise exception 'Days must be supplied as a JSON array';
  end if;

  for d in select value from jsonb_array_elements(p_days)
  loop
    for s in select value from jsonb_array_elements(coalesce(d->'stops','[]'::jsonb))
    loop
      v_stop_id := nullif(s->>'stop_id','')::uuid;
      if v_stop_id is null or not exists (
        select 1 from public.route_stops rs where rs.id=v_stop_id and rs.route_id=p_route_id
      ) then raise exception 'A day references a stop outside this route'; end if;
    end loop;
  end loop;

  delete from public.route_days where route_id=p_route_id;
  for d in select value from jsonb_array_elements(p_days)
  loop
    insert into public.route_days(route_id,day_number,travel_date,title,start_time,end_time,time_budget_minutes)
    values (
      p_route_id,(d->>'day_number')::integer,nullif(d->>'travel_date','')::date,
      coalesce(nullif(d->>'title',''),'Day '||(d->>'day_number')),
      coalesce(nullif(d->>'start_time','')::time,'10:00'::time),
      coalesce(nullif(d->>'end_time','')::time,'18:00'::time),
      coalesce(nullif(d->>'time_budget_minutes','')::integer,480)
    ) returning id into v_day_id;
    for s in select value from jsonb_array_elements(coalesce(d->'stops','[]'::jsonb))
    loop
      insert into public.route_day_stops(day_id,stop_id,position,planned_arrival,status)
      values (
        v_day_id,(s->>'stop_id')::uuid,(s->>'position')::integer,
        nullif(s->>'planned_arrival','')::time,
        coalesce(nullif(s->>'status',''),'planned')
      );
    end loop;
  end loop;
  return true;
end;
$$;
create or replace function public.my_trip_plans()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select coalesce(jsonb_agg(jsonb_build_object('trip', t.id, 'rev', t.plan_rev, 'stops',
    coalesce((select jsonb_agg(public.trip_stop_json(s) order by s.day, s.position, s.created_at) from public.trip_stops s
      where s.trip_id = t.id and (s.crew_id is null or s.crew_id = m.crew_id)), '[]'::jsonb))), '[]'::jsonb)
  from (select x.trip_id, public.trip_crew_of(x.trip_id) as crew_id from (
      select p.trip_id from public.trip_people p where p.user_id = auth.uid()
      union
      select c.trip_id from public.trip_crews c join public.family_members f on f.family_id = c.family_id where f.user_id = auth.uid()
    ) x where auth.uid() is not null) m
  join public.trips t on t.id = m.trip_id where m.crew_id is not null;
$$;
create or replace function public.save_trip_plan(p_trip uuid, p_rev integer, p_stops jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_rev integer; v_known uuid[]; r record;
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can change the plan for everybody'; end if;
  select plan_rev into v_rev from public.trips where id = p_trip for update;
  if v_rev is distinct from p_rev then raise exception 'The plan has just been changed on another phone. Look at it again first'; end if;
  if jsonb_typeof(p_stops) is distinct from 'array' or jsonb_array_length(p_stops) > 150 then raise exception 'The plan is too long'; end if;
  select coalesce(array_agg(id), '{}') into v_known from public.trip_stops where trip_id = p_trip and crew_id is null;
  delete from public.trip_stops where trip_id = p_trip and crew_id is null;
  -- A number is kept only when it was already in this plan.
  for r in select value as stop, ordinality::int as n from jsonb_array_elements(p_stops) with ordinality loop
    perform public.put_trip_stop(p_trip, null, r.n, case when (r.stop->>'id') = any(select x::text from unnest(v_known) x) then r.stop else r.stop - 'id' end);
  end loop;
  update public.trips set plan_rev = plan_rev + 1 where id = p_trip returning plan_rev into v_rev;
  return v_rev;
end;
$$;
create or replace function public.go_to_trip_stop(p_stop uuid, p_go boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_trip uuid; v_crew uuid;
begin
  select trip_id into v_trip from public.trip_stops where id = p_stop and crew_id is null;
  if not found then raise exception 'This stop is not in the plan any more'; end if;
  v_crew := public.trip_crew_of(v_trip);
  if v_crew is null or not public.trip_my_crew(v_crew) then raise exception 'A grown-up of your crew decides'; end if;
  perform 1 from public.trips where id = v_trip for update;
  update public.trip_stops set without = case when p_go then array_remove(without, v_crew) else array_append(array_remove(without, v_crew), v_crew) end where id = p_stop;
  update public.trips set plan_rev = plan_rev + 1 where id = v_trip;
  return true;
end;
$$;
create or replace function public.trip_common_place(p_trip uuid, p_place text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select exists (select 1 from public.trip_stops s where s.trip_id = p_trip and s.crew_id is null and s.name || '|' || coalesce(nullif(s.address, ''), s.name) = p_place);
$$;
create or replace function public.sees_walk_ticket(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select exists (select 1 from public.walk_tickets t where t.id = p_id and t.keep_until >= current_date and (
    t.made_by = auth.uid()
    or (t.seen_by = 'all' and t.trip_id is not null and public.trip_crew_of(t.trip_id) is not null)
    or (t.seen_by = 'crew' and t.trip_id is not null and t.crew_id is not null and public.trip_crew_of(t.trip_id) = t.crew_id)
    or (t.seen_by = 'all' and t.trip_id is null and t.route_id is not null and public.walks_route(t.route_id))));
$$;
drop function if exists public.guide_parts_seen(uuid, uuid), public.trip_left_out(uuid), public.stop_open(uuid), public.guide_link_title(uuid, text, text), public.stop_marked(), public.route_guide_marked(), public.guide_place_marks(), public.guide_mark(uuid),
  public.route_plan_opened(), public.route_suggestion_opened(), public.guide_open_plan(uuid, uuid, jsonb), public.guide_key_closed(uuid, uuid, text), public.guide_spot(uuid, text, double precision, double precision),
  public.guide_copy_of(uuid, uuid, text, double precision, double precision), public.guide_had(uuid, uuid), public.guide_stop_open(uuid, uuid);
commit;
