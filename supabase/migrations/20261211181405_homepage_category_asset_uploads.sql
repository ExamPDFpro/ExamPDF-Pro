create policy "category image uploads"
on storage.objects for insert to authenticated
with check (bucket_id='covers' and name like 'categories/%' and has_perm('categories','edit'));

create policy "category image updates"
on storage.objects for update to authenticated
using (bucket_id='covers' and name like 'categories/%' and has_perm('categories','edit'))
with check (bucket_id='covers' and name like 'categories/%' and has_perm('categories','edit'));

create policy "homepage branding asset uploads"
on storage.objects for insert to authenticated
with check (bucket_id='covers' and name like 'branding/%' and has_perm('homepage','edit'));

create policy "homepage branding asset updates"
on storage.objects for update to authenticated
using (bucket_id='covers' and name like 'branding/%' and has_perm('homepage','edit'))
with check (bucket_id='covers' and name like 'branding/%' and has_perm('homepage','edit'));
