-- Make family membership checks independent from family_members RLS.
begin;

create or replace function public.is_family_member(p_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.family_members fm
    where fm.family_id = p_family_id
      and fm.user_id = auth.uid()
  );
$$;

create or replace function public.can_manage_family(p_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.family_members fm
    where fm.family_id = p_family_id
      and fm.user_id = auth.uid()
      and fm.role in ('owner','admin')
  );
$$;

drop policy if exists routes_insert_member on public.routes;
create policy routes_insert_member on public.routes
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (
    (family_id is null and visibility in ('private','public'))
    or (
      family_id is not null
      and public.is_family_member(family_id)
    )
  )
);

commit;
