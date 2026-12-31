-- Way back from 20270102100000_audio_fragments.sql. Nothing is deleted: creators, their terms and what they made stay, closed.
-- The page asks, gets no answer and shows no audio. Going forth again: the migration once more.
do $$ begin if to_regprocedure('public.feature_on(uuid,text)') is not null then raise exception 'First run rollback/20270107_feature_flags.sql'; end if; end; $$;
revoke execute on function public.audio_here(jsonb), public.audio_may_hear(text) from public, anon, authenticated;
do $$
begin
  if to_regclass('storage.objects') is not null then drop policy if exists "audio: published only" on storage.objects; end if;
end;
$$;
