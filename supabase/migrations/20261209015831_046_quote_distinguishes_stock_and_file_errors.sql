-- Recovered from production Supabase migration history.
-- version: 20261209015831
-- name: 046_quote_distinguishes_stock_and_file_errors

create or replace function public.quote_order(p_product_ids uuid[],p_coupon text default null,p_ref text default null) returns jsonb language plpgsql security definer set search_path=public as $$
declare q jsonb;
begin
 if auth.uid() is null then raise exception 'login required';end if;
 perform public.check_rate('quote',40,interval '10 minutes');
 if exists(select 1 from unnest(coalesce(p_product_ids,'{}'::uuid[]))ids(id) join public.pdf_products p on p.id=ids.id where p.stock_mode='limited'and coalesce(p.stock_qty,0)<=0)then
  return jsonb_build_object('ok',false,'error','out_of_stock');
 end if;
 if exists(select 1 from unnest(coalesce(p_product_ids,'{}'::uuid[]))ids(id)join public.pdf_products p on p.id=ids.id
  where(p.product_type='pdf'and not exists(select 1 from public.pdf_secure_files f where f.product_id=p.id))
   or(p.product_type='combo'and(cardinality(p.combo_items)<2 or exists(select 1 from unnest(p.combo_items)ci(id)where not exists(select 1 from public.pdf_secure_files f where f.product_id=ci.id)))))
 then return jsonb_build_object('ok',false,'error','file_unavailable');end if;
 q:=public.compute_quote(auth.uid(),p_product_ids,p_coupon,p_ref);
 return q-'affiliate_id'-'link_id'-'commission_pct'-'coupon_id'-'self_blocked';
end $$;
