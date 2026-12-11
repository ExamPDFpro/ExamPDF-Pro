-- Recovered from production Supabase migration history.
-- version: 20261209014308
-- name: 027_duplicate_pdf_detection_rpc

create or replace function public.admin_find_duplicate_pdf(p_sha text) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_perm('pdf_files','view') then raise exception 'not allowed';end if;
 if coalesce(p_sha,'')!~'^[0-9a-f]{64}$'then raise exception 'invalid hash';end if;
 return (select jsonb_build_object('duplicate',true,'product_id',p.id,'title',p.title)from public.pdf_secure_files f join public.pdf_products p on p.id=f.product_id where f.sha256=p_sha limit 1);
end $$;
revoke all on function public.admin_find_duplicate_pdf(text)from public,anon;
grant execute on function public.admin_find_duplicate_pdf(text)to authenticated;
