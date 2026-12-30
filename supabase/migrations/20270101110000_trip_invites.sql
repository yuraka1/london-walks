-- One invitation for one person: used once, always answered by the organiser, turned off one by one.
-- NOT APPLIED ANYWHERE. Design: docs/DESIGN_INVITES.md. Way back: supabase/rollback/ and docs/RUNBOOK.md.
-- Safe to run again. Needs 20270101100000_trip_place_and_captain.sql before it.

-- The token itself is never stored, only its fingerprint. label: "for whom", a note of the crew. shown_name: the name of the inviter, if wanted.
create table if not exists public.trip_invites (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  crew_id uuid references public.trip_crews(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('crew','new')),
  token_hash text not null unique,
  label text check (char_length(label) between 1 and 60),
  shown_name text check (char_length(shown_name) between 1 and 60),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  used_at timestamptz
);
create table if not exists public.trip_requests (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null unique references public.trip_invites(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  crew_id uuid references public.trip_crews(id) on delete set null,
  name text not null check (char_length(name) between 1 and 60),
  state text not null default 'pending' check (state in ('pending','approved','declined','withdrawn','closed')),
  asked_at timestamptz not null default now(),
  answered_at timestamptz,
  answered_by uuid references auth.users(id) on delete set null
);
create table if not exists public.trip_requests_hidden (
  request_id uuid not null references public.trip_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (request_id, user_id)
);
create index if not exists trip_invites_trip_idx on public.trip_invites(trip_id);
create index if not exists trip_invites_crew_idx on public.trip_invites(crew_id);
create index if not exists trip_invites_created_by_idx on public.trip_invites(created_by);
create index if not exists trip_requests_trip_idx on public.trip_requests(trip_id);
create index if not exists trip_requests_user_idx on public.trip_requests(user_id);
create index if not exists trip_requests_crew_idx on public.trip_requests(crew_id);
create index if not exists trip_requests_answered_by_idx on public.trip_requests(answered_by);
create index if not exists trip_requests_hidden_user_idx on public.trip_requests_hidden(user_id);
create unique index if not exists trip_requests_one_pending on public.trip_requests(trip_id, user_id) where state = 'pending';
alter table public.trip_invites enable row level security;
alter table public.trip_requests enable row level security;
alter table public.trip_requests_hidden enable row level security;
revoke all on public.trip_invites, public.trip_requests, public.trip_requests_hidden from public, anon, authenticated;

alter table public.route_shares add column if not exists shown_name text check (char_length(shown_name) between 1 and 60);
-- "Anyone with the link joins at once" is gone. The column stays for the way back and is always true.
update public.trips set needs_ok = true where not needs_ok;
-- Only after a way back and forth again: what the old functions answered in between is written into the requests.
update public.trip_requests r set answered_at = now(), state = case when c.family_id is not null or exists (select 1 from public.trip_people p where p.crew_id = c.id and p.user_id = r.user_id) then 'approved' else 'withdrawn' end
  from public.trip_crews c where c.id = r.crew_id and r.state = 'pending' and c.status = 'in'
    and not exists (select 1 from public.trip_people p where p.crew_id = c.id and p.user_id = r.user_id and p.status = 'asking');

-- ---- when an invitation works ----
-- 24 hours after the last day has ended where the trip is, and a year at the latest. Days without a zone: nothing, so it does not work.
create or replace function public.trip_invite_until(p_made timestamptz, p_from date, p_to date, p_zone text)
returns timestamptz language sql stable set search_path = '' as $$
  select case when coalesce(p_to, p_from) is null then p_made + interval '1 year'
    when p_zone is not null then least(p_made + interval '1 year', ((coalesce(p_to, p_from) + 1)::timestamp at time zone p_zone) + interval '24 hours') end;
$$;
create or replace function public.trip_invite_works(p_invite uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_invites i
    join public.trips t on t.id = i.trip_id and t.status = 'open'
    join public.trip_crews c on c.id = i.crew_id and c.status = 'in' and (i.kind = 'new' or c.family_id is null)
    where i.id = p_invite and i.used_at is null and i.revoked_at is null
      and coalesce(public.trip_invite_until(i.created_at, t.starts_on, t.ends_on, t.time_zone) > now(), false));
$$;
-- What became of a request. "expired" is worked out and not stored; somebody who was in and has left is not "approved" any more.
create or replace function public.trip_request_state(p_request uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when r.state = 'pending' and not coalesce(public.trip_invite_until(i.created_at, t.starts_on, t.ends_on, t.time_zone) > now(), false) then 'expired'
    when r.state = 'approved' and not exists (select 1 from public.trip_crews c where c.id = r.crew_id and (c.family_id is not null
      or exists (select 1 from public.trip_people p where p.crew_id = c.id and p.user_id = r.user_id and p.status = 'in'))) then 'closed'
    else r.state end
  from public.trip_requests r join public.trip_invites i on i.id = r.invite_id join public.trips t on t.id = r.trip_id where r.id = p_request;
$$;
-- The issuing crew's captain and those allowed to invite, and the organiser.
create or replace function public.trip_sees_invite(p_invite uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_invites i where i.id = p_invite and (public.trip_can_run(i.trip_id) or public.trip_can_invite(i.crew_id)));
$$;

-- ---- rules at the tables ----
-- A crew ends, for whatever reason: its open invitations are off, and who waits for it does not wait any more.
create or replace function public.trip_crew_ends()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.trip_invites set revoked_at = now() where crew_id = old.id and used_at is null and revoked_at is null;
  update public.trip_requests set state = 'closed', answered_at = now() where crew_id = old.id and state = 'pending';
  return old;
end;
$$;
-- A request goes only with its person or with the whole trip. With the person goes what the crew had noted about them, and a crew
-- that was still asking. The invitation stays, used, and tells nobody by whom.
create or replace function public.trip_request_goes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.trip_invites set label = null where id = old.invite_id and label is not null;
  if old.state = 'pending' then delete from public.trip_crews where id = old.crew_id and status = 'asking'; end if;
  return null;
end;
$$;
-- The name shown on a link goes with the account of the person who chose it.
create or replace function public.forget_shown_name()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.shown_name := null;
  return new;
end;
$$;
drop trigger if exists trip_crew_ends on public.trip_crews;
create trigger trip_crew_ends before delete on public.trip_crews for each row execute function public.trip_crew_ends();
drop trigger if exists trip_request_goes on public.trip_requests;
create trigger trip_request_goes after delete on public.trip_requests for each row execute function public.trip_request_goes();
drop trigger if exists forget_shown_name on public.trip_invites;
create trigger forget_shown_name before update of created_by on public.trip_invites for each row when (new.created_by is null and new.shown_name is not null) execute function public.forget_shown_name();
drop trigger if exists forget_shown_name on public.route_shares;
create trigger forget_shown_name before update of created_by on public.route_shares for each row when (new.created_by is null and new.shown_name is not null) execute function public.forget_shown_name();

-- ---- making and turning off ----
-- p_list: [{"label": "Anna", "shown_name": null}, ...]. Each token is told once, here, and never again.
create or replace function public.make_invites(p_crew uuid, p_kind text, p_list jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_trip public.trips%rowtype; v_family uuid; v_one jsonb; v_token text; v_id uuid; v_label text; v_made jsonb := '[]'::jsonb;
begin
  if not public.trip_can_invite(p_crew) then raise exception 'Only the captain of the crew, or somebody the captain has allowed, can invite'; end if;
  if p_kind is null or p_kind not in ('crew','new') then raise exception 'Choose what the invitation is for'; end if;
  if p_list is null or jsonb_typeof(p_list) <> 'array' or jsonb_array_length(p_list) not between 1 and 20 or exists (select 1 from jsonb_array_elements(p_list) e
      where jsonb_typeof(e) <> 'object' or char_length(trim(coalesce(e->>'label', ''))) > 60 or char_length(trim(coalesce(e->>'shown_name', ''))) > 60) then
    raise exception 'Say whom you invite';
  end if;
  -- One after another for the whole trip, so that the number of open ones is right.
  perform public.trip_lock((select c.trip_id from public.trip_crews c where c.id = p_crew));
  select t.* into v_trip from public.trips t join public.trip_crews c on c.trip_id = t.id where c.id = p_crew;
  -- Asked again behind the lock: a captain may have left while this waited.
  if not found or not public.trip_can_invite(p_crew) then raise exception 'Only the captain of the crew, or somebody the captain has allowed, can invite'; end if;
  select family_id into v_family from public.trip_crews where id = p_crew;
  if v_trip.status <> 'open' then return jsonb_build_object('problem', 'waiting'); end if;
  if p_kind = 'crew' and v_family is not null then return jsonb_build_object('problem', 'family_crew'); end if;
  if coalesce(v_trip.ends_on, v_trip.starts_on) is not null and v_trip.time_zone is null then return jsonb_build_object('problem', 'zone'); end if;
  if public.trip_invite_until(now(), v_trip.starts_on, v_trip.ends_on, v_trip.time_zone) <= now() then return jsonb_build_object('problem', 'over'); end if;
  if (select count(*) from public.trip_invites i where i.crew_id = p_crew and public.trip_invite_works(i.id)) + jsonb_array_length(p_list) > 20 then return jsonb_build_object('problem', 'too_many'); end if;
  for v_one in select e from jsonb_array_elements(p_list) e loop
    v_token := encode(extensions.gen_random_bytes(16), 'hex');
    v_label := nullif(trim(coalesce(v_one->>'label', '')), '');
    insert into public.trip_invites(trip_id, crew_id, created_by, kind, token_hash, label, shown_name)
    values (v_trip.id, p_crew, auth.uid(), p_kind, encode(extensions.digest(v_token, 'sha256'), 'hex'), v_label, nullif(trim(coalesce(v_one->>'shown_name', '')), ''))
    returning id into v_id;
    v_made := v_made || jsonb_build_object('id', v_id, 'label', v_label, 'token', v_token);
  end loop;
  return jsonb_build_object('invites', v_made);
end;
$$;

-- Turning off does not take back a request that was already made: the organiser says no to that.
create or replace function public.revoke_invite(p_invite uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  perform public.trip_lock((select i.trip_id from public.trip_invites i where i.id = p_invite));
  if not public.trip_sees_invite(p_invite) then raise exception 'Only the crew that invited or the organiser can turn this off'; end if;
  update public.trip_invites set revoked_at = now() where id = p_invite and used_at is null and revoked_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
create or replace function public.revoke_trip_invites(p_trip uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can turn off all invitations'; end if;
  perform public.trip_lock(p_trip);
  update public.trip_invites set revoked_at = now() where trip_id = p_trip and used_at is null and revoked_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- For the organiser all of the trip, for a captain or an allowed person those of the own crew. Never a token.
create or replace function public.my_trip_invites(p_trip uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'label', i.label, 'kind', i.kind, 'crew', i.crew_id, 'made', i.created_at,
      'until', public.trip_invite_until(i.created_at, t.starts_on, t.ends_on, t.time_zone),
      'state', case when r.id is not null then public.trip_request_state(r.id) when i.used_at is not null then 'used' when i.revoked_at is not null then 'off'
        when public.trip_invite_works(i.id) then 'open' else 'expired' end,
      'request', r.id, 'name', r.name) order by i.created_at desc, i.id), '[]'::jsonb)
  from public.trip_invites i join public.trips t on t.id = i.trip_id left join public.trip_requests r on r.invite_id = i.id
  where i.trip_id = p_trip and auth.uid() is not null and public.trip_sees_invite(i.id)
    and not exists (select 1 from public.trip_requests_hidden h where h.request_id = r.id and h.user_id = auth.uid());
$$;

-- ---- opening and asking ----
-- Everything that does not work gives the same answer: nothing.
create or replace function public.open_invite(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_i public.trip_invites%rowtype; v_t public.trips%rowtype; v_request uuid; v_mine text;
begin
  if p_token is null or char_length(p_token) <> 32 then return null; end if;
  select * into v_i from public.trip_invites where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then return null; end if;
  select * into v_t from public.trips where id = v_i.trip_id;
  if auth.uid() is not null then
    select id into v_request from public.trip_requests where invite_id = v_i.id and user_id = auth.uid();
    if found then return jsonb_build_object('state', public.trip_request_state(v_request), 'title', v_t.title); end if;
  end if;
  if not public.trip_invite_works(v_i.id) then return null; end if;
  if auth.uid() is null then
    return jsonb_strip_nulls(jsonb_build_object('title', case when v_t.preview_title then v_t.title end, 'city', case when v_t.preview_city then v_t.city end, 'by', v_i.shown_name));
  end if;
  v_mine := public.trip_my_state(v_t.id);
  if v_mine = 'in' then return jsonb_build_object('already_in_trip', true, 'title', v_t.title); end if;
  if v_mine = 'asking' then return jsonb_build_object('state', 'pending', 'title', v_t.title); end if;
  return jsonb_build_object('title', v_t.title, 'city', v_t.city, 'from', v_t.starts_on, 'to', v_t.ends_on, 'kind', v_i.kind,
    'crew', (select c.name from public.trip_crews c where c.id = v_i.crew_id),
    'organiser', (select c.name from public.trip_crews c where c.trip_id = v_t.id and c.organiser limit 1),
    'grown_up', public.trip_grown_up(auth.uid()));
end;
$$;

-- Uses the invitation and makes the request in one step. Every answer but a new "pending" leaves the invitation as it was.
create or replace function public.ask_to_join(p_token text, p_with_family boolean, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_i public.trip_invites%rowtype; v_request uuid; v_mine text; v_family uuid; v_crew uuid; v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_token is null or char_length(p_token) <> 32 then return jsonb_build_object('problem', 'gone'); end if;
  select * into v_i from public.trip_invites where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then return jsonb_build_object('problem', 'gone'); end if;
  -- Always in this order, see trip_lock.
  perform public.trip_lock(v_i.trip_id);
  perform 1 from public.trip_crews where id = v_i.crew_id for share;
  select * into v_i from public.trip_invites where id = v_i.id for update;
  if not found then return jsonb_build_object('problem', 'gone'); end if;
  select id into v_request from public.trip_requests where invite_id = v_i.id and user_id = auth.uid();
  if found then return jsonb_build_object('state', public.trip_request_state(v_request)); end if;
  if not public.trip_invite_works(v_i.id) then return jsonb_build_object('problem', 'gone'); end if;
  v_mine := public.trip_my_state(v_i.trip_id);
  if v_mine = 'in' then return jsonb_build_object('problem', 'already_in_trip'); end if;
  if v_mine = 'asking' then return jsonb_build_object('state', 'pending'); end if;
  if not public.trip_grown_up(auth.uid()) then return jsonb_build_object('problem', 'child'); end if;
  if char_length(v_name) not between 1 and 60 then return jsonb_build_object('problem', 'name'); end if;
  if coalesce(p_with_family, false) then
    select m.family_id into v_family from public.family_members m where m.user_id = auth.uid() and m.role in ('owner','admin') order by m.joined_at desc limit 1;
    -- A family comes as a crew of its own, never into the crew of somebody else.
    if v_family is null or v_i.kind = 'crew' then return jsonb_build_object('problem', 'family'); end if;
  end if;
  if v_i.kind = 'crew' then
    v_crew := v_i.crew_id;
    insert into public.trip_people(trip_id, user_id, crew_id, status) values (v_i.trip_id, auth.uid(), v_crew, 'asking');
  else
    if (select count(*) from public.trip_crews where trip_id = v_i.trip_id) >= 20 then return jsonb_build_object('problem', 'full'); end if;
    insert into public.trip_crews(trip_id, name, family_id, status, invited_by, created_by)
    values (v_i.trip_id, v_name, v_family, 'asking', v_i.crew_id, auth.uid()) returning id into v_crew;
    if v_family is null then insert into public.trip_people(trip_id, user_id, crew_id) values (v_i.trip_id, auth.uid(), v_crew); end if;
  end if;
  insert into public.trip_requests(invite_id, trip_id, user_id, crew_id, name) values (v_i.id, v_i.trip_id, auth.uid(), v_crew, v_name);
  update public.trip_invites set used_at = now() where id = v_i.id;
  return jsonb_build_object('state', 'pending');
end;
$$;

-- What the signed-in person has asked for. Trips they are in are in my_trips.
create or replace function public.my_requests()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', t.title, 'state', s.state, 'asked', r.asked_at) order by r.asked_at desc, r.id), '[]'::jsonb)
  from public.trip_requests r join public.trips t on t.id = r.trip_id cross join lateral (select public.trip_request_state(r.id) as state) s
  where auth.uid() is not null and r.user_id = auth.uid() and s.state in ('pending','declined','withdrawn','closed','expired')
    and not exists (select 1 from public.trip_requests_hidden h where h.request_id = r.id and h.user_id = auth.uid());
$$;
-- Only for the person who hides it. Nothing is deleted and nobody else sees less.
create or replace function public.hide_request(p_request uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.trip_requests r where r.id = p_request and (r.user_id = auth.uid() or public.trip_sees_invite(r.invite_id))) then
    raise exception 'This request is not here';
  end if;
  perform public.trip_lock((select r.trip_id from public.trip_requests r where r.id = p_request));
  if public.trip_request_state(p_request) = 'pending' then return false; end if;
  insert into public.trip_requests_hidden(request_id, user_id) values (p_request, auth.uid()) on conflict do nothing;
  return true;
end;
$$;

-- ---- what there was, with the new rules ----
create or replace function public.create_trip(p_title text, p_from date, p_to date, p_with_family boolean, p_crew text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_family uuid; v_role text; v_trip uuid; v_crew uuid; v_with boolean := coalesce(p_with_family, false);
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if (select count(*) from public.trips where created_by = auth.uid()) >= 50 then raise exception 'You have too many trips. Delete old ones first'; end if;
  -- Whoever is a member somewhere is one here too: the same rule as for invitations and captains.
  select family_id, role into v_family, v_role from public.family_members where user_id = auth.uid() order by (role = 'member') desc, joined_at desc limit 1;
  -- A member, often a child, starts a trip for the family; a grown-up opens it to friends.
  if v_role = 'member' then v_with := true; end if;
  if v_with and v_family is null then raise exception 'You have no family here yet'; end if;
  insert into public.trips(title, starts_on, ends_on, status, created_by, family_id)
  values (trim(p_title), p_from, p_to, case when v_role = 'member' then 'waiting' else 'open' end, auth.uid(), case when v_with then v_family end)
  returning id into v_trip;
  insert into public.trip_crews(trip_id, name, family_id, organiser, status, created_by)
  values (v_trip, trim(p_crew), case when v_with then v_family end, true, 'in', auth.uid()) returning id into v_crew;
  if not v_with then insert into public.trip_people(trip_id, user_id, crew_id) values (v_trip, auth.uid(), v_crew); end if;
  return v_trip;
end;
$$;

-- p_needs_ok stays for pages that are still open and changes nothing: the organiser is always asked.
create or replace function public.update_trip(p_trip uuid, p_title text, p_from date, p_to date, p_needs_ok boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.trip_can_run(p_trip) then raise exception 'Only the organiser can change the trip'; end if;
  update public.trips set title = trim(p_title), starts_on = p_from, ends_on = p_to where id = p_trip;
  return found;
end;
$$;

create or replace function public.answer_trip_crew(p_crew uuid, p_yes boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_trip uuid;
begin
  select trip_id into v_trip from public.trip_crews where id = p_crew;
  if not found then return false; end if;
  if not public.trip_can_run(v_trip) then raise exception 'Only the organiser can answer'; end if;
  perform public.trip_lock(v_trip);
  perform 1 from public.trip_crews where id = p_crew and status = 'asking' for no key update;
  if not found then return false; end if;
  update public.trip_requests set state = case when p_yes then 'approved' else 'declined' end, answered_at = now(), answered_by = auth.uid() where crew_id = p_crew and state = 'pending';
  if p_yes then update public.trip_crews set status = 'in' where id = p_crew;
  else delete from public.trip_crews where id = p_crew; end if;
  return true;
end;
$$;

-- Only the organiser. Before, the crew itself could let somebody into the trip.
create or replace function public.answer_trip_person(p_crew uuid, p_user uuid, p_yes boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_trip uuid;
begin
  select trip_id into v_trip from public.trip_crews where id = p_crew;
  if not found or not public.trip_can_run(v_trip) then raise exception 'Only the organiser can answer'; end if;
  perform public.trip_lock(v_trip);
  perform 1 from public.trip_crews where id = p_crew and status = 'in' for no key update;
  if not found then return false; end if;
  perform 1 from public.trip_people where crew_id = p_crew and user_id = p_user and status = 'asking' for update;
  if not found then return false; end if;
  update public.trip_requests set state = case when p_yes then 'approved' else 'declined' end, answered_at = now(), answered_by = auth.uid()
    where crew_id = p_crew and user_id = p_user and state = 'pending';
  if p_yes then update public.trip_people set status = 'in' where crew_id = p_crew and user_id = p_user;
  else delete from public.trip_people where crew_id = p_crew and user_id = p_user; end if;
  return true;
end;
$$;

-- Leaving, or taking back a request that has not been answered. Who follows a captain is decided at the table.
create or replace function public.leave_trip(p_trip uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_crew public.trip_crews%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform public.trip_lock(p_trip);
  select c.* into v_crew from public.trip_people p join public.trip_crews c on c.id = p.crew_id where p.trip_id = p_trip and p.user_id = auth.uid();
  if found then
    -- Friends in the crew of the organiser may go; only the organiser may not.
    if v_crew.organiser and v_crew.captain = auth.uid() then raise exception 'The organiser cannot leave. Delete the trip instead'; end if;
    update public.trip_requests set state = 'withdrawn', answered_at = now() where trip_id = p_trip and user_id = auth.uid() and state = 'pending';
    delete from public.trip_people where trip_id = p_trip and user_id = auth.uid();
    return true;
  end if;
  select c.* into v_crew from public.trip_crews c where c.trip_id = p_trip and c.family_id is not null and public.can_manage_family(c.family_id) limit 1;
  if not found then raise exception 'Only a grown-up of the family can leave the trip'; end if;
  if v_crew.organiser then raise exception 'The organiser cannot leave. Delete the trip instead'; end if;
  update public.trip_requests set state = 'withdrawn', answered_at = now() where crew_id = v_crew.id and state = 'pending';
  delete from public.trip_crews where id = v_crew.id;
  return true;
end;
$$;

create or replace function public.remove_trip_crew(p_crew uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_trip uuid := (select trip_id from public.trip_crews where id = p_crew);
begin
  if not public.trip_can_run(v_trip) then raise exception 'Only the organiser can remove a crew'; end if;
  perform public.trip_lock(v_trip);
  delete from public.trip_crews where id = p_crew and not organiser;
  return found;
end;
$$;

-- Everything one person may see about their trips. Requests go only to the organiser. The members of a crew go only to its captain,
-- who decides which of them may invite; "waits": allowed by the captain before and not confirmed.
create or replace function public.my_trips()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', t.id, 'title', t.title, 'from', t.starts_on, 'to', t.ends_on, 'mine', s.mine)
    || case when s.mine = 'asking' then '{}'::jsonb else jsonb_build_object(
      'status', t.status, 'needs_ok', true, 'run', s.run, 'can_delete', s.run or (t.status = 'waiting' and t.created_by = auth.uid()),
      'city', t.city, 'zone', t.time_zone, 'preview_title', t.preview_title, 'preview_city', t.preview_city,
      'crews', (select jsonb_agg(jsonb_build_object(
          'id', c.id, 'name', c.name, 'status', c.status, 'organiser', c.organiser, 'family', c.family_id is not null,
          'mine', public.trip_my_crew(c.id) or (c.family_id is not null and public.is_family_member(c.family_id)),
          'speak', public.trip_my_crew(c.id),
          'can_invite', t.status = 'open' and public.trip_can_invite(c.id),
          'members', case when c.captain = auth.uid() then (select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'name', coalesce(f.display_name, 'Someone'), 'can_invite', q.can_invite and q.can_invite_by is not null,
              'waits', q.can_invite and q.can_invite_by is null, 'may', public.trip_grown_up(q.user_id)) order by q.in_since, q.user_id)
            from public.trip_people q left join public.profiles f on f.user_id = q.user_id where q.crew_id = c.id and q.status = 'in' and q.user_id <> auth.uid()) end,
          'invited_by', (select i.name from public.trip_crews i where i.id = c.invited_by),
          'who', case when c.status = 'asking' then (select p.display_name from public.profiles p where p.user_id = c.created_by) end,
          'asking', case when s.run then coalesce((select jsonb_agg(jsonb_build_object('user_id', q.user_id, 'name', coalesce(f.display_name, 'Someone')))
            from public.trip_people q left join public.profiles f on f.user_id = q.user_id where q.crew_id = c.id and q.status = 'asking'), '[]'::jsonb) end
        ) order by c.organiser desc, c.created_at)
        from public.trip_crews c where c.trip_id = t.id and (c.status = 'in' or s.run))) end
    order by t.starts_on nulls last, t.created_at desc), '[]'::jsonb)
  from public.trips t cross join lateral (select public.trip_my_state(t.id) as mine, public.trip_can_run(t.id) as run) s
  where auth.uid() is not null and s.mine is not null
    and (t.id in (select trip_id from public.trip_people where user_id = auth.uid())
      or t.id in (select c.trip_id from public.trip_crews c join public.family_members m on m.family_id = c.family_id where m.user_id = auth.uid()));
$$;

-- ---- closed for pages that are still open: the old links let nobody in ----
create or replace function public.open_trip_invite(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$ select null::jsonb; $$;
create or replace function public.new_trip_link(p_crew uuid)
returns text language sql stable security definer set search_path = public as $$ select null::text; $$;
create or replace function public.join_trip(p_token text, p_kind text, p_name text, p_crew uuid default null)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  raise exception 'Open the link again to update the app';
end;
$$;

-- ---- a walk that is shared ----
create or replace function public.open_shared_walk(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select s.content || case when s.shown_name is null then '{}'::jsonb else jsonb_build_object('by', s.shown_name) end from public.route_shares s
  join public.routes r on r.id = s.route_id and r.deleted_at is null
  where char_length(p_token) = 32 and s.token = p_token and s.expires_at > now();
$$;
-- One more parameter. The function with three has to go: with both, a call with three could mean either.
drop function if exists public.share_route(uuid, uuid[], text);
create or replace function public.share_route(p_route_id uuid, p_stop_ids uuid[], p_note text default ''::text, p_name text default null)
returns text language plpgsql security definer set search_path = public as $$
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
create or replace function public.new_share_link(p_route uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_token text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route is null or not public.can_edit_route(p_route) then raise exception 'You are not allowed to share this walk'; end if;
  update public.route_shares set token = encode(extensions.gen_random_bytes(16), 'hex'), expires_at = now() + interval '1 year' where route_id = p_route returning token into v_token;
  return v_token;
end;
$$;

revoke execute on function public.trip_invite_until(timestamptz, date, date, text), public.trip_invite_works(uuid), public.trip_request_state(uuid), public.trip_sees_invite(uuid),
  public.trip_crew_ends(), public.trip_request_goes(), public.forget_shown_name() from public, anon, authenticated;
revoke execute on function public.make_invites(uuid, text, jsonb), public.revoke_invite(uuid), public.revoke_trip_invites(uuid), public.my_trip_invites(uuid), public.ask_to_join(text, boolean, text),
  public.my_requests(), public.hide_request(uuid), public.share_route(uuid, uuid[], text, text), public.new_share_link(uuid) from public, anon;
grant execute on function public.make_invites(uuid, text, jsonb), public.revoke_invite(uuid), public.revoke_trip_invites(uuid), public.my_trip_invites(uuid), public.ask_to_join(text, boolean, text),
  public.my_requests(), public.hide_request(uuid), public.share_route(uuid, uuid[], text, text), public.new_share_link(uuid) to authenticated;
revoke execute on function public.open_invite(text) from public;
grant execute on function public.open_invite(text) to anon, authenticated;
