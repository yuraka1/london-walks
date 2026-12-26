-- WARNING: This is a destructive bootstrap/reset script. It DROPS all London Walks tables listed below.
-- Do not rerun this file against a database containing live user data. Use incremental migrations in supabase/migrations/ instead.
-- Clean reset of London Walks objects only. Does not drop Supabase schemas, auth users, or extensions.
drop table if exists public.route_versions cascade;
drop table if exists public.itinerary_proposals cascade;
drop table if exists public.route_suggestions cascade;
drop table if exists public.route_stops cascade;
drop table if exists public.route_access cascade;
drop table if exists public.routes cascade;
drop table if exists public.family_invites cascade;
drop table if exists public.family_members cascade;
drop table if exists public.families cascade;

drop function if exists public.accept_family_invite(text) cascade;
drop function if exists public.create_family_invite(uuid,text,text) cascade;
drop function if exists public.create_family(text) cascade;
drop function if exists public.can_edit_route(uuid) cascade;
drop function if exists public.can_view_route(uuid) cascade;
drop function if exists public.can_manage_family(uuid) cascade;
drop function if exists public.is_family_member(uuid) cascade;
drop function if exists public.guard_route_scope() cascade;
drop function if exists public.set_updated_at() cascade;

begin;

-- London Walks: initial Supabase schema
-- Run the entire script in Supabase SQL Editor.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

create table if not exists public.family_invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin','member')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references public.families(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  city text,
  travel_date date,
  start_time time,
  travel_mode text not null default 'walking' check (travel_mode in ('walking','cycling','driving','transit')),
  visibility text not null default 'family' check (visibility in ('private','family','selected','public')),
  description text,
  revision integer not null default 1,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (visibility <> 'family' or family_id is not null)
);

create table if not exists public.route_access (
  route_id uuid not null references public.routes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  can_edit boolean not null default false,
  granted_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (route_id, user_id)
);

create table if not exists public.route_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  position integer not null check (position >= 0),
  name text not null,
  address text not null,
  latitude double precision,
  longitude double precision,
  arrival_time time,
  visit_minutes integer check (visit_minutes is null or visit_minutes between 0 and 1440),
  opening_hours text,
  hours_checked_at timestamptz,
  hours_source text,
  notes text,
  created_at timestamptz not null default now(),
  unique (route_id, position)
);

create table if not exists public.route_suggestions (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  proposed_by uuid not null references auth.users(id) on delete cascade,
  title text,
  message text,
  suggested_stops jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','withdrawn')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.itinerary_proposals (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  proposed_by uuid not null references auth.users(id) on delete cascade,
  based_on_revision integer not null,
  title text not null,
  rationale text,
  proposal jsonb not null,
  status text not null default 'proposed' check (status in ('proposed','accepted','edited','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.route_versions (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  revision integer not null,
  snapshot jsonb not null,
  changed_by uuid not null references auth.users(id) on delete restrict,
  change_note text,
  created_at timestamptz not null default now(),
  unique (route_id, revision)
);

create index if not exists family_members_user_idx on public.family_members(user_id);
create index if not exists routes_family_idx on public.routes(family_id) where deleted_at is null;
create index if not exists routes_owner_idx on public.routes(owner_id) where deleted_at is null;
create index if not exists route_stops_route_position_idx on public.route_stops(route_id, position);
create index if not exists route_suggestions_route_idx on public.route_suggestions(route_id, status);
create index if not exists itinerary_proposals_route_idx on public.itinerary_proposals(route_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at = now(); return new; end $$;

drop trigger if exists routes_set_updated_at on public.routes;
create trigger routes_set_updated_at before update on public.routes
for each row execute function public.set_updated_at();

-- Keep ownership and family boundaries immutable from the client.
-- Only the route owner may change visibility.
create or replace function public.guard_route_scope()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Route owner cannot be changed';
  end if;
  if new.family_id is distinct from old.family_id then
    raise exception 'Route family cannot be changed';
  end if;
  if new.visibility is distinct from old.visibility and old.owner_id <> auth.uid() then
    raise exception 'Only the route owner can change visibility';
  end if;
  return new;
end;
$$;

drop trigger if exists routes_guard_scope on public.routes;
create trigger routes_guard_scope before update on public.routes
for each row execute function public.guard_route_scope();

-- SECURITY DEFINER helpers avoid recursive RLS evaluation on family_members.
create or replace function public.is_family_member(p_family_id uuid)
returns boolean language plpgsql stable security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.family_members fm
    where fm.family_id = p_family_id and fm.user_id = auth.uid()
  );
end;
$$;

create or replace function public.can_manage_family(p_family_id uuid)
returns boolean language plpgsql stable security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.family_members fm
    where fm.family_id = p_family_id and fm.user_id = auth.uid()
      and fm.role in ('owner','admin')
  );
end;
$$;

create or replace function public.can_view_route(p_route_id uuid)
returns boolean language plpgsql stable security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.routes r
    where r.id = p_route_id and r.deleted_at is null
      and (
        r.owner_id = auth.uid()
        or r.visibility = 'public'
        or (r.family_id is not null and r.visibility = 'family' and public.is_family_member(r.family_id))
        or (r.visibility = 'selected' and exists (
          select 1 from public.route_access ra where ra.route_id = r.id and ra.user_id = auth.uid()
        ))
      )
  );
end;
$$;

create or replace function public.can_edit_route(p_route_id uuid)
returns boolean language plpgsql stable security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.routes r
    where r.id = p_route_id and r.deleted_at is null
      and (
        r.owner_id = auth.uid()
        or (r.family_id is not null and r.visibility = 'family' and public.is_family_member(r.family_id))
        or exists (
          select 1 from public.route_access ra
          where ra.route_id = r.id and ra.user_id = auth.uid() and ra.can_edit
        )
      )
  );
end;
$$;

-- Create a family and make its creator the owner.
create or replace function public.create_family(p_name text)
returns uuid language plpgsql security definer
set search_path = public
as $$
declare v_family_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if trim(coalesce(p_name,'')) = '' then raise exception 'Family name is required'; end if;
  insert into public.families(name, created_by) values (trim(p_name), auth.uid())
  returning id into v_family_id;
  insert into public.family_members(family_id, user_id, role)
  values (v_family_id, auth.uid(), 'owner');
  return v_family_id;
end;
$$;

-- Creates a single-use invitation. The returned token is shown once to the inviter,
-- who can share it with the invited person. The invited person must sign in with
-- the matching Google account email before accepting.
create or replace function public.create_family_invite(p_family_id uuid, p_email text, p_role text default 'member')
returns text language plpgsql security definer
set search_path = public
as $$
declare v_token text;
begin
  if not public.can_manage_family(p_family_id) then raise exception 'Not authorised to invite members'; end if;
  if lower(trim(coalesce(p_email,''))) = '' then raise exception 'Email is required'; end if;
  if p_role not in ('admin','member') then raise exception 'Invalid invite role'; end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.family_invites(family_id,email,role,token_hash,invited_by)
  values (p_family_id, lower(trim(p_email)), p_role, encode(extensions.digest(v_token,'sha256'),'hex'), auth.uid());
  return v_token;
end;
$$;

create or replace function public.accept_family_invite(p_token text)
returns uuid language plpgsql security definer
set search_path = public
as $$
declare v_invite public.family_invites%rowtype;
declare v_email text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_email := lower(coalesce(auth.jwt()->>'email',''));
  select * into v_invite from public.family_invites
  where token_hash = encode(extensions.digest(p_token,'sha256'),'hex')
    and accepted_at is null and expires_at > now()
  for update;
  if not found then raise exception 'Invitation is invalid or expired'; end if;
  if v_email <> lower(v_invite.email) then raise exception 'Sign in with the Google account invited by email'; end if;
  insert into public.family_members(family_id,user_id,role)
  values (v_invite.family_id,auth.uid(),v_invite.role)
  on conflict (family_id,user_id) do update set role = excluded.role;
  update public.family_invites set accepted_at = now() where id = v_invite.id;
  return v_invite.family_id;
end;
$$;

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;
alter table public.routes enable row level security;
alter table public.route_access enable row level security;
alter table public.route_stops enable row level security;
alter table public.route_suggestions enable row level security;
alter table public.itinerary_proposals enable row level security;
alter table public.route_versions enable row level security;

drop policy if exists families_select_member on public.families;
create policy families_select_member on public.families for select
using (public.is_family_member(id));

drop policy if exists family_members_select_member on public.family_members;
create policy family_members_select_member on public.family_members for select
using (public.is_family_member(family_id));

drop policy if exists family_invites_select_admin on public.family_invites;
create policy family_invites_select_admin on public.family_invites for select
using (public.can_manage_family(family_id));

drop policy if exists routes_select_visible on public.routes;
create policy routes_select_visible on public.routes for select
using (
  deleted_at is null and (
    owner_id = auth.uid()
    or visibility = 'public'
    or (visibility = 'family' and family_id is not null and public.is_family_member(family_id))
    or (visibility = 'selected' and exists (
      select 1 from public.route_access ra where ra.route_id = id and ra.user_id = auth.uid()
    ))
  )
);

drop policy if exists routes_insert_member on public.routes;
create policy routes_insert_member on public.routes for insert
with check (
  owner_id = auth.uid()
  and (
    (family_id is null and visibility in ('private','public'))
    or (family_id is not null and public.is_family_member(family_id))
  )
);

drop policy if exists routes_update_editor on public.routes;
create policy routes_update_editor on public.routes for update
using (
  owner_id = auth.uid()
  or (family_id is not null and visibility = 'family' and public.is_family_member(family_id))
  or exists (select 1 from public.route_access ra where ra.route_id = id and ra.user_id = auth.uid() and ra.can_edit)
)
with check (
  owner_id = auth.uid()
  or (family_id is not null and visibility = 'family' and public.is_family_member(family_id))
  or exists (select 1 from public.route_access ra where ra.route_id = id and ra.user_id = auth.uid() and ra.can_edit)
);

drop policy if exists routes_delete_owner_or_family on public.routes;
create policy routes_delete_owner_or_family on public.routes for delete
using (
  owner_id = auth.uid()
  or (family_id is not null and visibility = 'family' and public.is_family_member(family_id))
);

drop policy if exists route_access_select_route_viewer on public.route_access;
create policy route_access_select_route_viewer on public.route_access for select
using (public.can_view_route(route_id) or exists (
  select 1 from public.routes r where r.id = route_id and r.owner_id = auth.uid()
));

drop policy if exists route_access_manage_route_editor on public.route_access;
create policy route_access_manage_route_editor on public.route_access for all
using (exists (select 1 from public.routes r where r.id = route_id and r.owner_id = auth.uid()))
with check (exists (select 1 from public.routes r where r.id = route_id and r.owner_id = auth.uid()));

drop policy if exists route_stops_select_route_viewer on public.route_stops;
create policy route_stops_select_route_viewer on public.route_stops for select
using (public.can_view_route(route_id));

drop policy if exists route_stops_insert_route_editor on public.route_stops;
create policy route_stops_insert_route_editor on public.route_stops for insert
with check (public.can_edit_route(route_id));

drop policy if exists route_stops_update_route_editor on public.route_stops;
create policy route_stops_update_route_editor on public.route_stops for update
using (public.can_edit_route(route_id)) with check (public.can_edit_route(route_id));

drop policy if exists route_stops_delete_route_editor on public.route_stops;
create policy route_stops_delete_route_editor on public.route_stops for delete
using (public.can_edit_route(route_id));

drop policy if exists route_suggestions_select_family on public.route_suggestions;
create policy route_suggestions_select_family on public.route_suggestions for select
using (public.can_view_route(route_id));

drop policy if exists route_suggestions_insert_member on public.route_suggestions;
create policy route_suggestions_insert_member on public.route_suggestions for insert
with check (proposed_by = auth.uid() and public.can_view_route(route_id));

drop policy if exists route_suggestions_update_family_editor on public.route_suggestions;
create policy route_suggestions_update_family_editor on public.route_suggestions for update
using (public.can_edit_route(route_id)) with check (public.can_edit_route(route_id));

drop policy if exists itinerary_proposals_select_family on public.itinerary_proposals;
create policy itinerary_proposals_select_family on public.itinerary_proposals for select
using (public.can_view_route(route_id));

drop policy if exists itinerary_proposals_insert_member on public.itinerary_proposals;
create policy itinerary_proposals_insert_member on public.itinerary_proposals for insert
with check (proposed_by = auth.uid() and public.can_view_route(route_id));

drop policy if exists itinerary_proposals_update_editor on public.itinerary_proposals;
create policy itinerary_proposals_update_editor on public.itinerary_proposals for update
using (public.can_edit_route(route_id)) with check (public.can_edit_route(route_id));

drop policy if exists route_versions_select_route_viewer on public.route_versions;
create policy route_versions_select_route_viewer on public.route_versions for select
using (public.can_view_route(route_id));

drop policy if exists route_versions_insert_route_editor on public.route_versions;
create policy route_versions_insert_route_editor on public.route_versions for insert
with check (changed_by = auth.uid() and public.can_edit_route(route_id));

grant usage on schema public to authenticated;
grant select on public.families, public.family_members, public.family_invites to authenticated;
grant select, insert, update on public.routes to authenticated;
grant select, insert, update, delete on public.route_access, public.route_stops to authenticated;
grant select, insert, update on public.route_suggestions, public.itinerary_proposals to authenticated;
grant select, insert on public.route_versions to authenticated;
grant execute on function public.create_family(text) to authenticated;
grant execute on function public.create_family_invite(uuid,text,text) to authenticated;
grant execute on function public.accept_family_invite(text) to authenticated;
grant execute on function public.is_family_member(uuid) to authenticated;
grant execute on function public.can_manage_family(uuid) to authenticated;
grant execute on function public.can_view_route(uuid) to authenticated;
grant execute on function public.can_edit_route(uuid) to authenticated;

commit;
