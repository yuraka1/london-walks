-- One link per walk for people outside the family. The link holds its own copy of chosen places:
-- no dates, times, notes, marks, names or GPS. Later edits stay private until the link is updated.
create table if not exists public.route_shares (
  route_id uuid primary key references public.routes(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  content jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists route_shares_created_by_idx on public.route_shares(created_by);
alter table public.route_shares enable row level security;
revoke all on public.route_shares from public, anon, authenticated;
grant select, delete on public.route_shares to authenticated;
create policy route_shares_select on public.route_shares for select to authenticated using (public.can_edit_route(route_id));
create policy route_shares_delete on public.route_shares for delete to authenticated using (public.can_edit_route(route_id));

create or replace function public.share_route(p_route_id uuid, p_stop_ids uuid[], p_note text default '')
returns text language plpgsql security definer
set search_path = public
as $$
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
  on conflict (route_id) do update set content = excluded.content, updated_at = now()
  returning token into v_token;
  return v_token;
end;
$$;

-- Works without signing in, but only for somebody who has the exact link.
create or replace function public.open_shared_walk(p_token text)
returns jsonb language sql stable security definer
set search_path = public
as $$
  select s.content from public.route_shares s
  join public.routes r on r.id = s.route_id and r.deleted_at is null
  where char_length(p_token) = 32 and s.token = p_token;
$$;

revoke execute on function public.share_route(uuid,uuid[],text) from public, anon;
revoke execute on function public.open_shared_walk(text) from public;
grant execute on function public.share_route(uuid,uuid[],text) to authenticated;
grant execute on function public.open_shared_walk(text) to anon, authenticated;
