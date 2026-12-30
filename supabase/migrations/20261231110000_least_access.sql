-- People get no more rights on the tables than the app uses. Found by the review of 30 December 2026, docs/SECURITY_FINDINGS.md.
-- Safe to run again. The way back is in the same file.

-- 1. Emptying a table, triggers and references: Supabase gives these to everybody by default. The API cannot use them,
--    but row level security does not stop them either, so nobody needs to hold them.
do $$
declare v_more text := case when current_setting('server_version_num')::int >= 170000 then ', maintain' else '' end;
begin
  execute 'revoke truncate, references, trigger' || v_more || ' on all tables in schema public from anon, authenticated';
  execute 'alter default privileges in schema public revoke truncate, references, trigger' || v_more || ' on tables from anon, authenticated';
end;
$$;

-- 2. Tables no version of the app reads or writes any more (recording a walk went away in 109, the others were never used).
--    The recorded points are where somebody has been. The rows stay; only the way to them through the API is closed.
revoke all on public.route_track_points, public.route_track_sessions, public.route_visit_events, public.route_versions, public.itinerary_proposals from anon, authenticated;
-- Rights on single columns stay behind when only the table is named, so these two are named too.
revoke update (ended_at) on public.route_track_sessions from authenticated;
revoke update (departed_at) on public.route_visit_events from authenticated;

-- 3. An invitation never changes the owner of a family. Before, an owner who opened one sent to the own address
--    became a member, and the family was left without an owner.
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
  insert into public.family_members as m (family_id,user_id,role)
  values (v_invite.family_id,auth.uid(),v_invite.role)
  on conflict (family_id,user_id) do update set role = excluded.role where m.role <> 'owner';
  update public.family_invites set accepted_at = now() where id = v_invite.id;
  return v_invite.family_id;
end;
$$;

-- 4. A function for triggers only.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
