-- 1. Ideas that do not belong to a walk yet, with "me too" from others in the family.
-- 2. Members look at family routes and suggest ideas; the family owner and admins change routes.
-- Existing routes, stops and ideas are not changed.

create table if not exists public.family_ideas (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  proposed_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  route_id uuid references public.routes(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists family_ideas_family_idx on public.family_ideas(family_id, created_at desc);
create index if not exists family_ideas_route_idx on public.family_ideas(route_id);
create index if not exists family_ideas_author_idx on public.family_ideas(proposed_by);

create table if not exists public.family_idea_votes (
  idea_id uuid not null references public.family_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);
create index if not exists family_idea_votes_user_idx on public.family_idea_votes(user_id);

alter table public.family_ideas enable row level security;
alter table public.family_idea_votes enable row level security;
revoke all on public.family_ideas, public.family_idea_votes from public, anon, authenticated;
grant select, delete on public.family_ideas to authenticated;
grant insert (family_id, proposed_by, title) on public.family_ideas to authenticated;
grant update (route_id) on public.family_ideas to authenticated;
grant select, delete on public.family_idea_votes to authenticated;
grant insert (idea_id, user_id) on public.family_idea_votes to authenticated;

create policy family_ideas_select on public.family_ideas for select to authenticated
using (public.is_family_member(family_id));
create policy family_ideas_insert on public.family_ideas for insert to authenticated
with check (proposed_by = (select auth.uid()) and public.is_family_member(family_id));
create policy family_ideas_update on public.family_ideas for update to authenticated
using (public.can_manage_family(family_id))
with check (public.can_manage_family(family_id) and (
  route_id is null or exists (select 1 from public.routes r where r.id = route_id and r.family_id = family_ideas.family_id)
));
create policy family_ideas_delete on public.family_ideas for delete to authenticated
using (public.can_manage_family(family_id) or (proposed_by = (select auth.uid()) and public.is_family_member(family_id)));

create policy family_idea_votes_select on public.family_idea_votes for select to authenticated
using (exists (select 1 from public.family_ideas i where i.id = idea_id and public.is_family_member(i.family_id)));
create policy family_idea_votes_insert on public.family_idea_votes for insert to authenticated
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.family_ideas i where i.id = idea_id and public.is_family_member(i.family_id)
));
create policy family_idea_votes_delete on public.family_idea_votes for delete to authenticated
using (user_id = (select auth.uid()));

-- Family routes are changed by the family owner and admins only.
create or replace function public.can_edit_route(p_route_id uuid)
returns boolean language sql stable security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.routes r
    where r.id = p_route_id
      and r.deleted_at is null
      and (
        (r.family_id is null and r.owner_id = auth.uid())
        or (r.family_id is not null and (r.visibility = 'family' or r.owner_id = auth.uid()) and public.can_manage_family(r.family_id))
        or exists (
          select 1 from public.route_access ra
          where ra.route_id = r.id and ra.user_id = auth.uid() and ra.can_edit
        )
      )
  );
$$;

drop policy if exists routes_insert_member on public.routes;
create policy routes_insert_member on public.routes for insert
with check (owner_id = auth.uid() and (
  (family_id is null and visibility in ('private','public'))
  or (family_id is not null and public.can_manage_family(family_id))
));
drop policy if exists routes_update_editor on public.routes;
create policy routes_update_editor on public.routes for update
using (public.can_edit_route(id))
with check (
  (family_id is null and owner_id = auth.uid())
  or (family_id is not null and public.can_manage_family(family_id))
  or public.can_edit_route(id)
);
drop policy if exists routes_delete_owner_or_family on public.routes;
create policy routes_delete_owner_or_family on public.routes for delete
using (public.can_edit_route(id));

create or replace function public.create_family_route(
  p_family_id uuid, p_title text, p_city text default null, p_travel_date date default null,
  p_start_time time without time zone default null, p_travel_mode text default 'walking'
)
returns uuid language plpgsql security definer
set search_path = public
as $$
declare
  v_route_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_family_id is null or not public.can_manage_family(p_family_id) then
    raise exception 'Only the family owner and admins can save walks';
  end if;
  if trim(coalesce(p_title, '')) = '' then raise exception 'Route title is required'; end if;
  insert into public.routes (owner_id, family_id, title, city, travel_date, start_time, travel_mode, visibility)
  values (auth.uid(), p_family_id, trim(p_title), p_city, p_travel_date, p_start_time, coalesce(nullif(p_travel_mode, ''), 'walking'), 'family')
  returning id into v_route_id;
  return v_route_id;
end;
$$;

revoke execute on function public.can_edit_route(uuid) from public, anon;
revoke execute on function public.create_family_route(uuid,text,text,date,time,text) from public, anon;
grant execute on function public.can_edit_route(uuid) to authenticated;
grant execute on function public.create_family_route(uuid,text,text,date,time,text) to authenticated;
