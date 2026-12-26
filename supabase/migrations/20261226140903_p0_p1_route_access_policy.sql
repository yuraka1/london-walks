-- Remove duplicate SELECT access through the route_access FOR ALL policy.
drop policy if exists route_access_manage_route_editor on public.route_access;
create policy route_access_insert_owner on public.route_access
for insert to authenticated with check (
  exists (select 1 from public.routes r where r.id=route_access.route_id and r.owner_id=(select auth.uid()))
);
create policy route_access_update_owner on public.route_access
for update to authenticated using (
  exists (select 1 from public.routes r where r.id=route_access.route_id and r.owner_id=(select auth.uid()))
) with check (
  exists (select 1 from public.routes r where r.id=route_access.route_id and r.owner_id=(select auth.uid()))
);
create policy route_access_delete_owner on public.route_access
for delete to authenticated using (
  exists (select 1 from public.routes r where r.id=route_access.route_id and r.owner_id=(select auth.uid()))
);
