-- Личные фотографии не должны быть доступны по постоянной публичной ссылке.
-- Сначала переводим сохранённые URL в стабильные ссылки media:<path>, затем закрываем bucket.

update public.media_entries
set cover_url = 'media:' || split_part(cover_url, '/storage/v1/object/public/media/', 2)
where cover_url like '%/storage/v1/object/public/media/%';

update public.activity_entries
set cover_url = 'media:' || split_part(cover_url, '/storage/v1/object/public/media/', 2)
where cover_url like '%/storage/v1/object/public/media/%';

update public.thing_entries
set cover_url = 'media:' || split_part(cover_url, '/storage/v1/object/public/media/', 2)
where cover_url like '%/storage/v1/object/public/media/%';

update public.travel_entries t
set photos = (
  select coalesce(array_agg(
    case
      when photo like '%/storage/v1/object/public/media/%'
        then 'media:' || split_part(photo, '/storage/v1/object/public/media/', 2)
      else photo
    end
    order by ordinal
  ), '{}'::text[])
  from unnest(t.photos) with ordinality as p(photo, ordinal)
)
where exists (
  select 1 from unnest(t.photos) p(photo)
  where photo like '%/storage/v1/object/public/media/%'
);

update storage.buckets set public = false where id = 'media';

drop policy if exists "media_storage_select" on storage.objects;
create policy "media_storage_select_own"
  on storage.objects for select
  using (
    bucket_id = 'media'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
