-- A guide for one place of a walk (a museum, a castle), made by whoever may change the walk and read by everyone who sees it.
create table if not exists public.route_guides (
  route_id uuid not null references public.routes(id) on delete cascade,
  place text not null check (char_length(place) between 1 and 700),
  guide jsonb not null check (jsonb_typeof(guide) = 'object' and octet_length(guide::text) <= 60000),
  made_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (route_id, place)
);
create index if not exists route_guides_made_by_idx on public.route_guides(made_by);
alter table public.route_guides enable row level security;
revoke all on public.route_guides from public, anon, authenticated;
grant select on public.route_guides to authenticated;
create policy route_guides_select on public.route_guides for select to authenticated using (public.can_view_route(route_id));

create or replace function public.save_route_guide(p_route_id uuid, p_place text, p_guide jsonb)
returns boolean language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_route_id is null or not public.can_edit_route(p_route_id) then raise exception 'You are not allowed to change this walk'; end if;
  if (select count(*) from public.route_guides g where g.route_id = p_route_id and g.place <> p_place) >= 60 then raise exception 'There are too many guides in this walk'; end if;
  insert into public.route_guides (route_id, place, guide, made_by) values (p_route_id, p_place, p_guide, auth.uid())
  on conflict (route_id, place) do update set guide = excluded.guide, made_by = excluded.made_by, updated_at = now();
  return true;
end;
$$;
revoke execute on function public.save_route_guide(uuid, text, jsonb) from public, anon;
grant execute on function public.save_route_guide(uuid, text, jsonb) to authenticated;
