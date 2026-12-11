create policy "content assets uploads"
on storage.objects for insert to authenticated
with check (
  bucket_id in ('covers','pdf-previews')
  and name like 'content/%'
  and has_perm('content_types','edit')
);

create policy "content assets updates"
on storage.objects for update to authenticated
using (
  bucket_id in ('covers','pdf-previews')
  and name like 'content/%'
  and has_perm('content_types','edit')
)
with check (
  bucket_id in ('covers','pdf-previews')
  and name like 'content/%'
  and has_perm('content_types','edit')
);

create policy "content assets deletes"
on storage.objects for delete to authenticated
using (
  bucket_id in ('covers','pdf-previews')
  and name like 'content/%'
  and has_perm('content_types','delete')
);
