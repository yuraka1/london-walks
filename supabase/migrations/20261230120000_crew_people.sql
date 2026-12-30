-- How many of a crew are going, so that tickets for all crews can be counted together.
-- Only numbers and the ages of children, never names, and only when the crew says so itself. Null means it was not said.
alter table public.trip_crews add column if not exists people jsonb;

create or replace function public.say_crew_people(p_trip uuid, p_people jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_crew uuid := public.trip_crew_of(p_trip); v_clean jsonb; v_n integer;
begin
  if v_crew is null then raise exception 'You are not in this trip'; end if;
  if not public.trip_my_crew(v_crew) then raise exception 'Ask a grown-up of your crew'; end if;
  if p_people is not null then
    if jsonb_typeof(p_people) <> 'array' or jsonb_array_length(p_people) not between 1 and 20 then raise exception 'Say who is going'; end if;
    if exists (select 1 from jsonb_array_elements(p_people) e where jsonb_typeof(e) <> 'object' or coalesce(e->>'type', '') !~ '^(adult|student|senior|child ([0-9]|1[0-7]))$' or coalesce(e->>'count', '') !~ '^[1-9]$') then
      raise exception 'Say who is going';
    end if;
    select jsonb_agg(jsonb_build_object('type', x.type, 'count', x.n) order by x.type), sum(x.n) into v_clean, v_n
      from (select e->>'type' as type, sum((e->>'count')::int) as n from jsonb_array_elements(p_people) e group by 1) x;
    if v_n > 40 then raise exception 'There are too many people'; end if;
  end if;
  update public.trip_crews set people = v_clean where id = v_crew;
  return v_clean;
end;
$$;

-- Until a crew says who is going, it is known how many of it have the app: a number, without names.
create or replace function public.my_crew_people()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('trip', c.trip_id, 'crew', c.id, 'people', c.people,
    'known', (select count(*) from (select q.user_id from public.trip_people q where q.crew_id = c.id and q.status = 'in'
      union select f.user_id from public.family_members f where f.family_id = c.family_id) k))), '[]'::jsonb)
  from (select p.trip_id from public.trip_people p where p.user_id = auth.uid()
    union
    select x.trip_id from public.trip_crews x join public.family_members f on f.family_id = x.family_id where f.user_id = auth.uid()) m
  join public.trip_crews c on c.trip_id = m.trip_id
  where auth.uid() is not null and c.status = 'in' and public.trip_crew_of(m.trip_id) is not null;
$$;
revoke execute on function public.say_crew_people(uuid, jsonb), public.my_crew_people() from public, anon;
grant execute on function public.say_crew_people(uuid, jsonb), public.my_crew_people() to authenticated;
