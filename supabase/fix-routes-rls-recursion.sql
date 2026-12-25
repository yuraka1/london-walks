-- Fix recursive RLS evaluation between routes and route_access.
-- Helper functions run with their owner privileges and bypass table RLS.
begin;

create or replace function public.can_view_route(p_route_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.routes r
    where r.id = p_route_id
      and r.deleted_at is null
      and (
        r.owner_id = auth.uid()
        or r.visibility = 'public'
        or (
          r.visibility = 'family'
          and r.family_id is not null
          and public.is_family_member(r.family_id)
        )
        or (
          r.visibility = 'selected'
          and exists (
            select 1 from public.route_access ra
            where ra.route_id = r.id and ra.user_id = auth.uid()
          )
        )
      )
  );
$$;

create or replace function public.can_edit_route(p_route_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.routes r
    where r.id = p_route_id
      and r.deleted_at is null
      and (
        r.owner_id = auth.uid()
        or (
          r.family_id is not null
          and r.visibility = 'family'
          and public.is_family_member(r.family_id)
        )
        or exists (
          select 1 from public.route_access ra
          where ra.route_id = r.id
            and ra.user_id = auth.uid()
            and ra.can_edit
        )
      )
  );
$$;

drop policy if exists routes_select_visible on public.routes;
create policy routes_select_visible on public.routes
for select to authenticated
using (public.can_view_route(id));

drop policy if exists routes_insert_member on public.routes;
create policy routes_insert_member on public.routes
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (
    (family_id is null and visibility in ('private','public'))
    or (family_id is not null and public.is_family_member(family_id))
  )
);

drop policy if exists routes_update_editor on public.routes;
create policy routes_update_editor on public.routes
for update to authenticated
using (public.can_edit_route(id))
with check (
  owner_id = auth.uid()
  or (
    family_id is not null
    and visibility = 'family'
    and public.is_family_member(family_id)
  )
  or public.can_edit_route(id)
);

drop policy if exists route_access_select_route_viewer on public.route_access;
create policy route_access_select_route_viewer on public.route_access
for select to authenticated
using (public.can_view_route(route_id));

drop policy if exists route_access_manage_route_editor on public.route_access;
create policy route_access_manage_route_editor on public.route_access
for all to authenticated
using (
  exists (
    select 1 from public.routes r
    where r.id = route_id and r.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.routes r
    where r.id = route_id and r.owner_id = auth.uid()
  )
);

commit;
