-- A copy inside the live database, before the security steps of docs/RUNBOOK.md. The free plan of Supabase keeps no backups.
-- It helps when a step goes wrong, not when the whole project is lost. It only adds: nothing that is there is changed.
-- The API does not show this schema, and nobody but the owner of the database has any right on it. Keys and addresses for messages to phones are left out.
-- It stops when there is a copy already. Afterwards, when all is well: drop schema before_r1 cascade;
begin;
create schema before_r1;
revoke all on schema before_r1 from public, anon, authenticated;
do $$
declare t record;
begin
  for t in select tablename as name from pg_tables where schemaname = 'public' and tablename not in ('push_keys', 'push_devices') loop
    execute format('create table before_r1.%I as table public.%I', t.name, t.name);
  end loop;
end;
$$;
-- What the functions said and who had which right, for the way back.
create table before_r1.old_functions as select p.oid::regprocedure::text as name, pg_get_functiondef(p.oid) as text, p.proacl::text as rights
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');
create table before_r1.old_rights as select c.relname::text as name, c.relacl::text as rights from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r';
revoke all on all tables in schema before_r1 from public, anon, authenticated;
commit;
