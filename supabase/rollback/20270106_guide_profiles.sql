-- Way back of 20270106100000_guide_profiles.sql. Afterwards run 20270105100000_guide_content.sql again: it brings back the functions of before.
-- Series and lists are withdrawn first: the functions of before know only tours and would offer them for a day.
do $$ begin if to_regprocedure('public.feature_on(uuid,text)') is not null then raise exception 'First run rollback/20270107_feature_flags.sql'; end if; end; $$;
do $$
begin
  if exists (select 1 from public.guide_tours where kind in ('series', 'list') and published_at is not null and withdrawn_at is null) then
    raise exception 'There are series or lists that are not withdrawn. Withdraw them first';
  end if;
end;
$$;
drop function if exists public.guide_profile(uuid), public.guide_story(uuid), public.guide_area(text, text, double precision, double precision), public.guide_recommended(jsonb),
  public.guide_works_near(uuid, text[], text, double precision, double precision), public.guide_card(uuid, uuid), public.guide_rec(uuid, uuid);
-- Profiles, recommendations and series are the work of people, so the tables and columns stay, closed. guide_open_profile stays until the functions of before are back.
