-- Tickets with their codes: kept for the one who added them, and shown to those who walk together if they want it.
-- A code lets anybody in, so nothing here is public: not by a link, not in a copy of a walk. A week after the walk they are gone.
create table if not exists public.walk_tickets (
  id uuid primary key,
  made_by uuid not null references auth.users(id) on delete cascade,
  route_id uuid references public.routes(id) on delete set null,
  trip_id uuid references public.trips(id) on delete set null,
  crew_id uuid references public.trip_crews(id) on delete set null,
  seen_by text not null default 'me' check (seen_by in ('me', 'crew', 'all')),
  place text not null check (char_length(place) between 1 and 700),
  name text not null check (char_length(name) between 1 and 200),
  city text not null default '' check (char_length(city) <= 120),
  codes jsonb not null default '[]' check (jsonb_typeof(codes) = 'array' and jsonb_array_length(codes) <= 12 and octet_length(codes::text) <= 8000),
  marks jsonb not null default '{}' check (jsonb_typeof(marks) = 'object' and octet_length(marks::text) <= 4000),
  picture text not null check (octet_length(picture) between 20 and 1400000 and picture ~ '^[A-Za-z0-9+/]+=*$'),
  keep_until date not null,
  created_at timestamptz not null default now()
);
create index if not exists walk_tickets_made_by_idx on public.walk_tickets(made_by);
create index if not exists walk_tickets_route_idx on public.walk_tickets(route_id);
create index if not exists walk_tickets_trip_idx on public.walk_tickets(trip_id);
create index if not exists walk_tickets_crew_idx on public.walk_tickets(crew_id);
create index if not exists walk_tickets_until_idx on public.walk_tickets(keep_until);
alter table public.walk_tickets enable row level security;
revoke all on public.walk_tickets from public, anon, authenticated;

-- Who walks this walk: its owner, the family, or the people it was given to. A public walk is seen by more, its tickets are not.
create or replace function public.walks_route(p_route uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.routes r where r.id = p_route and r.deleted_at is null and (
    r.owner_id = auth.uid()
    or (r.family_id is not null and r.visibility = 'family' and public.is_family_member(r.family_id))
    or (r.visibility = 'selected' and exists (select 1 from public.route_access a where a.route_id = r.id and a.user_id = auth.uid()))));
$$;
create or replace function public.sees_walk_ticket(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.walk_tickets t where t.id = p_id and t.keep_until >= current_date and (
    t.made_by = auth.uid()
    or (t.seen_by = 'all' and t.trip_id is not null and public.trip_crew_of(t.trip_id) is not null)
    or (t.seen_by = 'crew' and t.trip_id is not null and t.crew_id is not null and public.trip_crew_of(t.trip_id) = t.crew_id)
    or (t.seen_by = 'all' and t.trip_id is null and t.route_id is not null and public.walks_route(t.route_id))));
$$;
create or replace function public.ticket_until(p_until date)
returns date language sql stable set search_path = public as $$
  select greatest(current_date + 7, least(coalesce(p_until, current_date + 90), current_date + 400));
$$;

-- Who sees it is checked here, in one place: a trip, or else a saved walk.
create or replace function public.set_walk_ticket(p_id uuid, p_seen text, p_route uuid, p_trip uuid, p_until date)
returns text language plpgsql security definer set search_path = public as $$
declare v_crew uuid; v_seen text := coalesce(p_seen, 'me');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if v_seen not in ('me', 'crew', 'all') then raise exception 'Invalid choice'; end if;
  if p_trip is not null then
    v_crew := public.trip_crew_of(p_trip);
    if v_crew is null then raise exception 'You are not in this trip'; end if;
  elsif p_route is not null then
    if not public.walks_route(p_route) then raise exception 'This is not your walk'; end if;
    if v_seen = 'crew' then v_seen := 'all'; end if;
  elsif v_seen <> 'me' then raise exception 'Save the walk first';
  end if;
  update public.walk_tickets set seen_by = v_seen, trip_id = p_trip, crew_id = v_crew, route_id = case when p_trip is null then p_route end, keep_until = public.ticket_until(p_until)
    where id = p_id and made_by = auth.uid();
  if not found then raise exception 'This ticket is not yours'; end if;
  return v_seen;
end;
$$;

-- The phone gives the id, so a ticket sent twice over a bad connection is still one.
create or replace function public.add_walk_ticket(p_id uuid, p_place text, p_name text, p_city text, p_codes jsonb, p_marks jsonb, p_picture text, p_seen text, p_route uuid, p_trip uuid, p_until date)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('walk_tickets' || auth.uid()::text, 0));
  if (select count(*) >= 60 or coalesce(sum(octet_length(t.picture)), 0) + octet_length(p_picture) > 25000000 from public.walk_tickets t where t.made_by = auth.uid() and t.id <> p_id) then
    raise exception 'There are too many tickets';
  end if;
  insert into public.walk_tickets (id, made_by, place, name, city, codes, marks, picture, keep_until)
    values (p_id, auth.uid(), p_place, p_name, coalesce(p_city, ''), coalesce(p_codes, '[]'), coalesce(p_marks, '{}'), p_picture, public.ticket_until(p_until))
    on conflict (id) do nothing;
  return public.set_walk_ticket(p_id, p_seen, p_route, p_trip, p_until);
end;
$$;

-- All of my own tickets, and those shown to me on this walk. The pictures are fetched one by one, only when the phone has none.
create or replace function public.my_walk_tickets(p_route uuid, p_trip uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'mine', t.made_by = auth.uid(), 'seen', t.seen_by, 'route', t.route_id, 'trip', t.trip_id, 'place', t.place, 'name', t.name,
    'city', t.city, 'codes', t.codes, 'marks', t.marks, 'until', t.keep_until, 'at', floor(extract(epoch from t.created_at) * 1000)) order by t.created_at, t.id), '[]'::jsonb)
  from public.walk_tickets t
  where (t.made_by = auth.uid() or (p_trip is not null and t.trip_id = p_trip) or (p_route is not null and t.route_id = p_route)) and public.sees_walk_ticket(t.id);
$$;
create or replace function public.walk_ticket_picture(p_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select t.picture from public.walk_tickets t where t.id = p_id and public.sees_walk_ticket(t.id);
$$;

-- Whose code it is, and that it was used: anybody who sees the ticket may say so. Null leaves things as they are.
create or replace function public.mark_walk_ticket(p_id uuid, p_code integer, p_who text, p_used boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_marks jsonb; v_one jsonb;
begin
  if p_code is null or p_code not between 0 and 11 then raise exception 'Invalid code'; end if;
  if not public.sees_walk_ticket(p_id) then raise exception 'This ticket is not here any more'; end if;
  select t.marks into v_marks from public.walk_tickets t where t.id = p_id for update;
  v_one := coalesce(v_marks -> p_code::text, '{}'::jsonb);
  if p_who is not null then
    v_one := v_one - 'who';
    if btrim(p_who) <> '' then v_one := v_one || jsonb_build_object('who', left(btrim(p_who), 40)); end if;
  end if;
  if p_used is not null and p_used is distinct from (v_one ? 'used') then
    v_one := v_one - 'used';
    if p_used then v_one := v_one || jsonb_build_object('used', floor(extract(epoch from now()) * 1000)); end if;
  end if;
  v_marks := v_marks || jsonb_build_object(p_code::text, v_one);
  update public.walk_tickets set marks = v_marks where id = p_id;
  return v_marks;
end;
$$;
create or replace function public.drop_walk_ticket(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.walk_tickets where id = p_id and made_by = auth.uid();
  return found;
end;
$$;

revoke execute on function public.walks_route(uuid), public.sees_walk_ticket(uuid), public.ticket_until(date) from public, anon, authenticated;
revoke execute on function public.set_walk_ticket(uuid, text, uuid, uuid, date), public.add_walk_ticket(uuid, text, text, text, jsonb, jsonb, text, text, uuid, uuid, date),
  public.my_walk_tickets(uuid, uuid), public.walk_ticket_picture(uuid), public.mark_walk_ticket(uuid, integer, text, boolean), public.drop_walk_ticket(uuid) from public, anon;
grant execute on function public.set_walk_ticket(uuid, text, uuid, uuid, date), public.add_walk_ticket(uuid, text, text, text, jsonb, jsonb, text, text, uuid, uuid, date),
  public.my_walk_tickets(uuid, uuid), public.walk_ticket_picture(uuid), public.mark_walk_ticket(uuid, integer, text, boolean), public.drop_walk_ticket(uuid) to authenticated;

-- Old tickets go away every night. The tests have no clock.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('walk-tickets-old', '41 2 * * *', $job$ delete from public.walk_tickets where keep_until < current_date $job$);
  end if;
end;
$$;
