-- Way back of 20270105100000_guide_content.sql. Afterwards run 20270102100000_audio_fragments.sql again: it brings back the two functions of before.
-- Take exclusive and premium sound back first (withdrawn_at in audio_versions): without this step it would be open to everybody with an account.
do $$ begin if to_regprocedure('public.feature_on(uuid,text)') is not null then raise exception 'First run rollback/20270107_feature_flags.sql'; end if; end; $$;
do $$
begin
  if exists (select 1 from public.guide_content c join public.audio_versions v on v.fragment_id = c.audio_id where c.visibility <> 'public' and v.published_at is not null and v.withdrawn_at is null) then
    raise exception 'There is exclusive or premium sound that is not withdrawn. Withdraw it first';
  end if;
end;
$$;
drop function if exists public.guide_tours_near(text, double precision, double precision), public.guide_tour(uuid), public.guide_here(jsonb),
  public.guide_tours_for(uuid, text, double precision, double precision), public.guide_tour_for(uuid, uuid), public.guide_here_for(uuid, jsonb), public.guide_piece(uuid, uuid);
-- Stories and tours are the work of people, so the tables stay, closed. To delete them for good: drop table guide_access, guide_tour_parts, guide_tours, guide_content, guide_places.
