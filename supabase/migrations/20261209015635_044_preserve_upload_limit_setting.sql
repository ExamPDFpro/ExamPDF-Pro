-- Recovered from production Supabase migration history.
-- version: 20261209015635
-- name: 044_preserve_upload_limit_setting

create or replace function public.validate_settings() returns trigger language plpgsql set search_path=public as $$
declare v jsonb;it jsonb;n int;
begin
 if jsonb_typeof(new.value)<>'object' then raise exception 'settings value must be a JSON object';end if;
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
  if not(new.value?'max_upload_mb')then
   n:=coalesce((old.value->>'max_upload_mb')::int,50);new.value:=jsonb_set(new.value,'{max_upload_mb}',to_jsonb(n),true);
  end if;
  begin n:=(new.value->>'max_upload_mb')::int;exception when others then raise exception 'max_upload_mb must be an integer';end;
  if n<1 or n>500 then raise exception 'max_upload_mb must be between 1 and 500';end if;
  if new.value?'download_limit' then begin n:=(new.value->>'download_limit')::int;exception when others then raise exception 'download_limit must be an integer';end;if n<1 or n>50 then raise exception 'download_limit must be between 1 and 50';end if;end if;
  if new.value?'watermark' and jsonb_typeof(new.value->'watermark')<>'boolean'then raise exception 'watermark must be true or false';end if;
 end if;
 return new;
end $$;
