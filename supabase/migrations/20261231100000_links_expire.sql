-- Links to a walk and invitations to a trip end by themselves. Until now they worked until somebody turned them off.
-- The tokens stay as they are: 16 random bytes from pgcrypto, 128 bits, unique, only in the part of the address after #,
-- which browsers do not send to any server. Who has the link needs no account to look: that is what links are for.
-- Safe to run again. The way back is in docs/SECURITY_FINDINGS.md.

alter table public.route_shares add column if not exists expires_at timestamptz not null default now() + interval '1 year';
alter table public.trip_links add column if not exists expires_at timestamptz not null default now() + interval '1 year';

-- One day more than the trip, because the day changes at another hour elsewhere. Without dates a trip is never over.
create or replace function public.trip_over(p_from date, p_to date)
returns boolean language sql stable
set search_path = ''
as $$ select coalesce(coalesce(p_to, p_from) < current_date - 1, false); $$;

-- The crew an invitation comes from, or nothing when the link is wrong, turned off or over.
create or replace function public.trip_link_crew(p_token text)
returns uuid language sql stable security definer
set search_path = public
as $$
  select c.id from public.trip_links l join public.trip_crews c on c.id = l.crew_id and c.status = 'in'
  join public.trips t on t.id = c.trip_id and t.status = 'open' and not public.trip_over(t.starts_on, t.ends_on)
  where char_length(p_token) = 32 and l.token = p_token and l.expires_at > now();
$$;

create or replace function public.open_shared_walk(p_token text)
returns jsonb language sql stable security definer
set search_path = public
as $$
  select s.content from public.route_shares s
  join public.routes r on r.id = s.route_id and r.deleted_at is null
  where char_length(p_token) = 32 and s.token = p_token and s.expires_at > now();
$$;

-- Without signing in: only the trip, its dates and who invites. The rest is for somebody who can answer.
create or replace function public.open_trip_invite(p_token text)
returns jsonb language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object('title', t.title, 'from', t.starts_on, 'to', t.ends_on, 'invited_by', c.name)
    || case when auth.uid() is null then '{}'::jsonb else jsonb_build_object(
      'needs_ok', t.needs_ok, 'trip_id', t.id, 'mine', public.trip_my_state(t.id),
      'role', (select m.role from public.family_members m where m.user_id = auth.uid() order by m.joined_at desc limit 1),
      'crews', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.created_at)
        from public.trip_crews x where x.trip_id = t.id and x.status = 'in' and x.family_id is null), '[]'::jsonb)) end
  from public.trip_crews c join public.trips t on t.id = c.trip_id where c.id = public.trip_link_crew(p_token);
$$;

create or replace function public.share_route(p_route_id uuid, p_stop_ids uuid[], p_note text DEFAULT ''::text)
returns text
language plpgsql
security definer
set search_path = public
AS $$
declare
  v_stops jsonb;
  v_token text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then raise exception 'You are not allowed to share this walk'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'The message is too long'; end if;
  select jsonb_agg(jsonb_build_object('name', s.name, 'address', s.address, 'lat', s.latitude, 'lon', s.longitude, 'minutes', s.visit_minutes) order by s.position)
  into v_stops from public.route_stops s where s.route_id = p_route_id and s.id = any(p_stop_ids);
  if v_stops is null then raise exception 'Choose at least one place'; end if;
  insert into public.route_shares(route_id, content, created_by)
  select r.id, jsonb_build_object('title', r.title, 'city', coalesce(r.city, ''), 'note', trim(coalesce(p_note, '')), 'stops', v_stops), auth.uid()
  from public.routes r where r.id = p_route_id
  on conflict (route_id) do update set content = excluded.content, updated_at = now(), expires_at = excluded.expires_at,
    -- A link that has already ended does not come back to life in old messages: the walk gets a new one.
    token = case when route_shares.expires_at > now() then route_shares.token else excluded.token end
  returning token into v_token;
  return v_token;
end;
$$;

create or replace function public.new_trip_link(p_crew uuid)
returns text
language plpgsql
security definer
set search_path = public
AS $$
declare v_token text;
begin
  if not public.trip_my_crew(p_crew) then raise exception 'Only this crew can change its link'; end if;
  update public.trip_links set token = encode(extensions.gen_random_bytes(16), 'hex'), expires_at = now() + interval '1 year' where crew_id = p_crew returning token into v_token;
  return v_token;
end;
$$;

create or replace function public.join_trip(p_token text, p_kind text, p_name text, p_crew uuid DEFAULT NULL::uuid)
returns text
language plpgsql
security definer
set search_path = public
AS $$
declare
  v_trip public.trips%rowtype; v_from uuid; v_family uuid; v_role text; v_state text; v_crew uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select c.id, c.trip_id into v_from, v_trip.id from public.trip_crews c where c.id = public.trip_link_crew(p_token);
  if not found then raise exception 'This invitation is turned off'; end if;
  select * into v_trip from public.trips where id = v_trip.id and status = 'open' for update;
  if not found then raise exception 'This invitation is turned off'; end if;
  v_state := public.trip_my_state(v_trip.id);
  if v_state is not null then return v_state; end if;
  select family_id, role into v_family, v_role from public.family_members where user_id = auth.uid() order by joined_at desc limit 1;
  if v_role = 'member' then raise exception 'Ask a grown-up in your family to open this link'; end if;

  if p_kind = 'join' then
    if not exists (select 1 from public.trip_crews where id = p_crew and trip_id = v_trip.id and status = 'in' and family_id is null) then
      raise exception 'This crew is not in the trip any more';
    end if;
    insert into public.trip_people(trip_id, user_id, crew_id, status) values (v_trip.id, auth.uid(), p_crew, 'asking');
    return 'asking';
  end if;
  if p_kind not in ('me','family') then raise exception 'Choose who comes with you'; end if;
  if p_kind = 'family' and v_family is null then raise exception 'You have no family here yet'; end if;
  if (select count(*) from public.trip_crews where trip_id = v_trip.id) >= 20 then raise exception 'This trip is full'; end if;
  v_state := case when v_trip.needs_ok then 'asking' else 'in' end;
  insert into public.trip_crews(trip_id, name, family_id, status, invited_by, created_by)
  values (v_trip.id, trim(p_name), case when p_kind = 'family' then v_family end, v_state, v_from, auth.uid()) returning id into v_crew;
  if p_kind = 'me' then insert into public.trip_people(trip_id, user_id, crew_id) values (v_trip.id, auth.uid(), v_crew); end if;
  if v_state = 'in' then insert into public.trip_links(crew_id) values (v_crew); end if;
  return v_state;
end;
$$;

-- A trip that is over shows no invitation any more, so nobody sends a dead link.
create or replace function public.my_trips()
returns jsonb
language sql
stable security definer
set search_path = public
AS $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', t.id, 'title', t.title, 'from', t.starts_on, 'to', t.ends_on, 'mine', s.mine)
    || case when s.mine = 'asking' then '{}'::jsonb else jsonb_build_object(
      'status', t.status, 'needs_ok', t.needs_ok, 'run', s.run, 'can_delete', s.run or (t.status = 'waiting' and t.created_by = auth.uid()),
      'crews', (select jsonb_agg(jsonb_build_object(
          'id', c.id, 'name', c.name, 'status', c.status, 'organiser', c.organiser, 'family', c.family_id is not null,
          'mine', public.trip_my_crew(c.id) or (c.family_id is not null and public.is_family_member(c.family_id)),
          'speak', public.trip_my_crew(c.id),
          'invited_by', (select i.name from public.trip_crews i where i.id = c.invited_by),
          'who', case when c.status = 'asking' then (select p.display_name from public.profiles p where p.user_id = c.created_by) end,
          'token', case when t.status = 'open' and not public.trip_over(t.starts_on, t.ends_on) and public.trip_my_crew(c.id) then (select l.token from public.trip_links l where l.crew_id = c.id) end,
          'asking', case when s.run or public.trip_my_crew(c.id) then coalesce((select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'name', coalesce(f.display_name, 'Someone')))
            from public.trip_people q left join public.profiles f on f.user_id = q.user_id where q.crew_id = c.id and q.status = 'asking'), '[]'::jsonb) end
        ) order by c.organiser desc, c.created_at)
        from public.trip_crews c where c.trip_id = t.id and (c.status = 'in' or s.run))) end
    order by t.starts_on nulls last, t.created_at desc), '[]'::jsonb)
  from public.trips t cross join lateral (select public.trip_my_state(t.id) as mine, public.trip_can_run(t.id) as run) s
  where auth.uid() is not null and s.mine is not null
    and (t.id in (select trip_id from public.trip_people where user_id = auth.uid())
      or t.id in (select c.trip_id from public.trip_crews c join public.family_members m on m.family_id = c.family_id where m.user_id = auth.uid()));
$$;

revoke execute on function public.trip_over(date, date) from public, anon, authenticated;
revoke execute on function public.trip_link_crew(text) from public, anon, authenticated;
