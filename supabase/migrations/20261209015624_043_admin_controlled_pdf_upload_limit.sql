-- Recovered from production Supabase migration history.
-- version: 20261209015624
-- name: 043_admin_controlled_pdf_upload_limit

update public.website_settings set value=jsonb_set(value,'{max_upload_mb}','50'::jsonb,true) where key='security';
update storage.buckets set file_size_limit=52428800 where id='paid-pdfs';
create or replace function public.validate_settings() returns trigger language plpgsql set search_path=public as $$
declare v jsonb;it jsonb;n int;
begin
 for v in select jsonb_path_query(new.value,'strict $.**') loop
  if jsonb_typeof(v)='string' and (v#>>'{}')~* '^\s*(javascript|data|vbscript):' then raise exception 'unsafe link rejected';end if;
 end loop;
 if new.key='social' then
  for v in select value from jsonb_each(new.value)loop
   if jsonb_typeof(v)='string' and length(v#>>'{}')>0 and(v#>>'{}')!~* '^https?://'then raise exception 'social links must start with http:// or https://';end if;
  end loop;
 elsif new.key in('social_links','pages') and jsonb_typeof(new.value->'items')='array'then
  for it in select * from jsonb_array_elements(new.value->'items')loop
   if length(coalesce(it->>'url',''))>0 and(it->>'url')!~* '^https?://'then raise exception 'links must start with http:// or https://';end if;
  end loop;
 elsif new.key='security' then
  if new.value ? 'max_upload_mb' then
   begin n:=(new.value->>'max_upload_mb')::int;exception when others then raise exception 'max_upload_mb must be an integer';end;
   if n<1 or n>500 then raise exception 'max_upload_mb must be between 1 and 500';end if;
  end if;
  if new.value ? 'download_limit' then
   begin n:=(new.value->>'download_limit')::int;exception when others then raise exception 'download_limit must be an integer';end;
   if n<1 or n>50 then raise exception 'download_limit must be between 1 and 50';end if;
  end if;
  if new.value ? 'watermark' and jsonb_typeof(new.value->'watermark')<>'boolean' then raise exception 'watermark must be true or false';end if;
 end if;
 return new;
end $$;
create or replace function public.admin_set_upload_limit(p_mb int) returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if not public.has_perm('pdf_files','edit')then raise exception 'not allowed';end if;
 if p_mb<1 or p_mb>500 then raise exception 'upload limit must be between 1 and 500 MB';end if;
 update storage.buckets set file_size_limit=p_mb::bigint*1048576 where id='paid-pdfs';
 if not found then raise exception 'paid-pdfs storage bucket not found';end if;
 insert into public.website_settings(key,value)values('security',jsonb_build_object('max_upload_mb',p_mb,'download_limit',5,'watermark',false))
 on conflict(key)do update set value=jsonb_set(public.website_settings.value,'{max_upload_mb}',to_jsonb(p_mb),true);
 return jsonb_build_object('max_upload_mb',p_mb,'bytes',p_mb::bigint*1048576);
end $$;
revoke all on function public.admin_set_upload_limit(int) from public,anon;
grant execute on function public.admin_set_upload_limit(int) to authenticated;
