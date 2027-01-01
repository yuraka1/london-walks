-- The sound could not be fetched at all: before it hands out a file, the storage asks for the facts about it, as an operation of its own
-- (object.get_authenticated_info), and the rule of 20270114100000_closed_places.sql answered only the download itself. Found on the test project.
-- Both are asked at every start and only for a file that the person may hear. Lists, addresses that work for a time, copying and moving stay closed.
-- Run again after 20270114100000_closed_places.sql, whenever that one is run again.
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "audio: published only" on storage.objects;
    create policy "audio: published only" on storage.objects for select to authenticated
      using (bucket_id = 'audio' and regexp_replace(coalesce(current_setting('storage.operation', true), ''), '^storage\.', '') in ('object.get_authenticated', 'object.get_authenticated_info') and public.audio_may_hear(name));
  end if;
end;
$$;
