-- Apply this patch in Supabase SQL Editor. Do NOT rerun supabase/schema.sql (it resets the London Walks tables).
create or replace function public.create_family_route(
  p_family_id uuid,
  p_title text,
  p_city text default null,
  p_travel_date date default null,
  p_start_time time default null,
  p_travel_mode text default 'walking'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_route_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_family_id is null or not exists (
    select 1
    from public.family_members fm
    where fm.family_id = p_family_id
      and fm.user_id = auth.uid()
  ) then
    raise exception 'You are not a member of this family';
  end if;

  if trim(coalesce(p_title, '')) = '' then
    raise exception 'Route title is required';
  end if;

  insert into public.routes (
    owner_id, family_id, title, city, travel_date,
    start_time, travel_mode, visibility
  )
  values (
    auth.uid(), p_family_id, trim(p_title), p_city, p_travel_date,
    p_start_time, coalesce(nullif(p_travel_mode, ''), 'walking'), 'family'
  )
  returning id into v_route_id;

  return v_route_id;
end;
$$;

revoke all on function public.create_family_route(uuid,text,text,date,time,text) from public;
grant execute on function public.create_family_route(uuid,text,text,date,time,text) to authenticated;
