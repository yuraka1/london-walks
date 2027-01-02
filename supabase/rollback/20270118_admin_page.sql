-- Back from 20270118100000_admin_page.sql. Ages that were confirmed on the page stay. admin.html then says that it could not be loaded.
begin;
do $$ begin if to_regclass('storage.objects') is not null then drop policy if exists "audio: for a reviewer" on storage.objects; end if; end; $$;
drop function if exists public.age_confirm(text, uuid, integer, text), public.age_list(), public.age_things(), public.age_may_fetch(), public.admin_me();
commit;
