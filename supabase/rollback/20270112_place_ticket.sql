-- The way back from 20270112100000_place_ticket.sql. The first of the way back. Run migrations/20270111100000_settings.sql again right after it:
-- it brings app_flags and person_country of before. In between nobody gets any switch.
begin;
drop function if exists public.place_ticket(), public.place_sign(text);
drop table if exists public.app_secret;
commit;
