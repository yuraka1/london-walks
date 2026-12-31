-- The old way with ChatGPT is for admins only, and admins have a list of their own: to be a tester does not make anybody an admin,
-- and to be an admin does not open what is for testers. docs/QUESTIONS.md, Q9, decisions 2 and 3.
-- Only the owner of the project writes the list and the switch, in the SQL editor:
--   insert into public.app_admins(user_id) values ('<number of the account>');
--   update public.planner_settings set data = data || '{"legacy_manual_ai": {"who": "admins", "on": false}}';
-- What this can do: the server says whether the app offers the old way. What it cannot: the questions are plain text in a public page, and
-- everybody may write one to ChatGPT by themselves.
-- After 20270107100000_feature_flags.sql, and again after it when that one is run once more. Safe to run again.
begin;

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from public, anon, authenticated;

-- who: nobody, testers or everyone; for legacy_manual_ai nobody or admins. Any other word, a word that belongs to another switch, and a list
-- that is empty, broken or not there all mean the same: off.
create or replace function public.feature_on(p_user uuid, p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v_who text := (select case when jsonb_typeof(s.data -> p_name -> 'who') = 'string' then s.data -> p_name ->> 'who' end from public.planner_settings s);
begin
  if p_name = 'legacy_manual_ai' then
    if p_user is null or v_who is distinct from 'admins' then return false; end if;
    begin
      return exists (select 1 from public.app_admins a where a.user_id = p_user);
    exception when others then return false;
    end;
  end if;
  if v_who = 'everyone' then return true; end if;
  if p_user is null or v_who is distinct from 'testers' then return false; end if;
  begin
    return exists (select 1 from public.app_testers t where t.user_id = p_user);
  exception when others then return false;
  end;
end;
$$;
revoke all on function public.feature_on(uuid, text) from public, anon, authenticated;

-- What plan-trip answers without a model (example days, their cities, counting again) belongs to the planner too. It asked for an account or a
-- pass only. Now it goes through a door like the others: a pass is no account, so it is good here only while the planner is there for everyone.
do $$
begin
  if (select strpos(p.prosrc, 'count_planner_use_inside') = 0 from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.count_planner_use(uuid)')) then
    drop function if exists public.count_planner_use_inside(uuid);
    alter function public.count_planner_use(uuid) rename to count_planner_use_inside;
  end if;
end;
$$;
create or replace function public.count_planner_use(p_who uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.feature_on(p_who, 'ai_planner') then return false; end if;
  return public.count_planner_use_inside(p_who);
end;
$$;
revoke all on function public.count_planner_use(uuid), public.count_planner_use_inside(uuid) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on function public.count_planner_use_inside(uuid) from service_role;
    grant execute on function public.count_planner_use(uuid) to service_role;
  end if;
end;
$$;
commit;
