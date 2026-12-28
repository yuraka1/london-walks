-- A call to the meeting point also reaches a phone whose app is closed. Each person switches it on for their own phone.
create table if not exists public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Only the push services of the browsers: the server never writes to any other address.
  endpoint text not null unique check (char_length(endpoint) <= 1000 and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{20,30}$'),
  created_at timestamptz not null default now()
);
create index if not exists push_devices_user_idx on public.push_devices(user_id);
-- The signing key of this app. The function makes it once; no person and no phone can read it.
create table if not exists public.push_keys (
  only_one boolean primary key default true check (only_one),
  public_key text not null,
  private_key jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_devices enable row level security;
alter table public.push_keys enable row level security;
revoke all on public.push_devices, public.push_keys from public, anon, authenticated;
alter table public.meets add column if not exists told_at timestamptz;
alter table public.meet_answers add column if not exists told_at timestamptz;

create or replace function public.save_push_device(p_endpoint text, p_p256dh text, p_auth text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  -- A phone belongs to whoever is signed in on it now.
  insert into public.push_devices(user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from public.push_devices where id in (select id from public.push_devices where user_id = auth.uid() order by created_at desc offset 10);
  return true;
end;
$$;
create or replace function public.drop_push_device(p_endpoint text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_devices where endpoint = p_endpoint and user_id = auth.uid(); return found;
end;
$$;

-- For the server function only. Whom to tell and in which words; each call and each "I can't find it" is told once.
create or replace function public.push_for_meet(p_meet uuid, p_user uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.meets%rowtype; v_crew uuid; v_name text; v_crew_name text;
begin
  select * into m from public.meets where id = p_meet and created_at > now() - interval '3 hours';
  if not found then return '[]'::jsonb; end if;
  if p_kind = 'call' then
    if m.user_id <> p_user then return '[]'::jsonb; end if;
    update public.meets set told_at = now() where id = m.id and told_at is null;
  elsif p_kind = 'lost' then
    update public.meet_answers set told_at = now() where meet_id = m.id and user_id = p_user and state = 'lost' and told_at is null;
  else return '[]'::jsonb; end if;
  if not found then return '[]'::jsonb; end if;

  select coalesce(display_name, 'Someone') into v_name from public.profiles where user_id = p_user;
  if m.trip_id is not null then
    select c.id, c.name into v_crew, v_crew_name from public.trip_crews c where c.trip_id = m.trip_id and c.status = 'in' and (exists (select 1 from public.trip_people p where p.crew_id = c.id and p.user_id = p_user and p.status = 'in')
      or exists (select 1 from public.family_members f where f.family_id = c.family_id and f.user_id = p_user)) limit 1;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth,
      'title', case when m.family_id is not null or w.crew_id = v_crew then coalesce(v_name, 'Someone') else coalesce(v_crew_name, 'A crew') end || case when p_kind = 'call' then ': meet here' else ' can''t find you' end,
      'body', case when m.hint <> '' then m.hint when p_kind = 'call' then 'Open to see the way.' else '' end))
    from (
      select x.user_id, (array_agg(x.crew_id))[1] as crew_id from (
        select f.user_id, null::uuid as crew_id from public.family_members f where f.family_id = m.family_id
        union all select p.user_id, c.id from public.trip_crews c join public.trip_people p on p.crew_id = c.id and p.status = 'in' where c.trip_id = m.trip_id and c.status = 'in'
        union all select f.user_id, c.id from public.trip_crews c join public.family_members f on f.family_id = c.family_id where c.trip_id = m.trip_id and c.status = 'in'
      ) x where x.user_id <> p_user and (p_kind = 'call' or x.user_id = m.user_id) group by x.user_id
    ) w join public.push_devices d on d.user_id = w.user_id), '[]'::jsonb);
end;
$$;

revoke execute on function public.push_for_meet(uuid,uuid,text) from public, anon, authenticated;
revoke execute on function public.save_push_device(text,text,text), public.drop_push_device(text) from public, anon;
grant execute on function public.save_push_device(text,text,text), public.drop_push_device(text) to authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.push_for_meet(uuid,uuid,text) to service_role;
    grant select, insert, delete on public.push_keys, public.push_devices to service_role;
  end if;
end;
$$;
