-- Family owner and admins can take back an invitation and remove a person.
-- Only new functions and a wider exception in the route guard: older app versions keep working.

create or replace function public.cancel_family_invite(p_invite_id uuid)
returns boolean language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.family_invites i
  where i.id = p_invite_id and i.accepted_at is null and public.can_manage_family(i.family_id);
  return found;
end;
$$;

-- A route never changes owner, except when its owner has left the family: then the family owner takes it over.
create or replace function public.guard_route_scope()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.owner_id is distinct from old.owner_id and not (
    old.family_id is not null
    and not exists (select 1 from public.family_members m where m.family_id = old.family_id and m.user_id = old.owner_id)
    and exists (select 1 from public.family_members m where m.family_id = old.family_id and m.user_id = new.owner_id and m.role = 'owner')
  ) then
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

-- The family routes stay in the family. The owner can remove anyone else; an admin can remove members only.
create or replace function public.remove_family_member(p_family_id uuid, p_user_id uuid)
returns boolean language plpgsql security definer
set search_path = public
as $$
declare
  v_mine text;
  v_theirs text;
  v_owner uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select role into v_mine from public.family_members where family_id = p_family_id and user_id = auth.uid();
  if v_mine is null or v_mine not in ('owner','admin') then raise exception 'Not authorised to remove people'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot remove yourself'; end if;
  select role into v_theirs from public.family_members where family_id = p_family_id and user_id = p_user_id for update;
  if not found then return false; end if;
  if v_theirs = 'owner' or (v_theirs = 'admin' and v_mine <> 'owner') then
    raise exception 'Only the family owner can remove an admin';
  end if;
  select user_id into v_owner from public.family_members where family_id = p_family_id and role = 'owner' limit 1;
  if v_owner is null then raise exception 'This family has no owner'; end if;

  delete from public.family_members where family_id = p_family_id and user_id = p_user_id;
  -- An invitation still waiting for the same person must not let them back in.
  delete from public.family_invites i using auth.users u
  where i.family_id = p_family_id and i.accepted_at is null and u.id = p_user_id and lower(i.email) = lower(u.email);
  delete from public.route_access a using public.routes r
  where a.route_id = r.id and r.family_id = p_family_id and a.user_id = p_user_id;
  update public.routes set owner_id = v_owner where family_id = p_family_id and owner_id = p_user_id;
  return true;
end;
$$;

revoke execute on function public.cancel_family_invite(uuid) from public, anon;
revoke execute on function public.remove_family_member(uuid,uuid) from public, anon;
revoke execute on function public.guard_route_scope() from public, anon, authenticated;
grant execute on function public.cancel_family_invite(uuid) to authenticated;
grant execute on function public.remove_family_member(uuid,uuid) to authenticated;
