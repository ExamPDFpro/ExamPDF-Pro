-- Recovered from production Supabase migration history.
-- version: 20261209014233
-- name: 024_hero_slide_storage_permissions

drop policy if exists "hero slide uploads" on storage.objects;
create policy "hero slide uploads" on storage.objects for insert to authenticated with check(bucket_id='covers' and name like 'hero/%' and public.has_perm('hero_slides','edit'));
drop policy if exists "hero slide updates" on storage.objects;
create policy "hero slide updates" on storage.objects for update to authenticated using(bucket_id='covers' and name like 'hero/%' and public.has_perm('hero_slides','edit')) with check(bucket_id='covers' and name like 'hero/%' and public.has_perm('hero_slides','edit'));
drop policy if exists "hero slide deletes" on storage.objects;
create policy "hero slide deletes" on storage.objects for delete to authenticated using(bucket_id='covers' and name like 'hero/%' and public.has_perm('hero_slides','delete'));
