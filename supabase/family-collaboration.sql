-- London Walks: family directory and suggestion review permissions
begin;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists profiles_select_self_or_family on public.profiles;
create policy profiles_select_self_or_family on public.profiles
for select to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.family_members fm
    where fm.user_id = profiles.user_id
      and public.is_family_member(fm.family_id)
  )
);

create or replace function public.sync_profile_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles(user_id,email,display_name,avatar_url,updated_at)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url',
    now()
  )
  on conflict (user_id) do update set
    email = excluded.email,
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_profile_sync on auth.users;
create trigger on_auth_user_profile_sync
after insert or update of email, raw_user_meta_data on auth.users
for each row execute function public.sync_profile_from_auth();

insert into public.profiles(user_id,email,display_name,avatar_url)
select id, lower(email),
       coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name'),
       raw_user_meta_data->>'avatar_url'
from auth.users
on conflict (user_id) do update set
  email = excluded.email,
  display_name = coalesce(excluded.display_name, public.profiles.display_name),
  avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
  updated_at = now();

grant select on public.profiles to authenticated;

drop policy if exists route_suggestions_update_family_editor on public.route_suggestions;
create policy route_suggestions_update_family_editor on public.route_suggestions
for update to authenticated
using (
  exists (
    select 1 from public.routes r
    where r.id = route_id
      and (
        r.owner_id = auth.uid()
        or (r.family_id is not null and public.can_manage_family(r.family_id))
      )
  )
)
with check (
  exists (
    select 1 from public.routes r
    where r.id = route_id
      and (
        r.owner_id = auth.uid()
        or (r.family_id is not null and public.can_manage_family(r.family_id))
      )
  )
);

commit;
