-- Recovered from production Supabase migration history.
-- version: 20261209014937
-- name: 034_exclude_test_orders_from_dashboard_and_downloads

create or replace function public.my_pdfs() returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('product_id',p.id,'slug',p.slug,'title',p.title,'title_bn',p.title_bn,'title_hi',p.title_hi,'cover_url',p.cover_url,'product_type',p.product_type,
 'purchased_at',pu.created_at,'downloads_left',greatest(pu.download_limit-pu.download_count,0),'download_limit',pu.download_limit,'has_file',exists(select 1 from public.pdf_secure_files f where f.product_id=p.id),
 'via_combo',not exists(select 1 from public.order_items oi where oi.order_id=pu.order_id and oi.product_id=pu.product_id))order by pu.created_at desc),'[]'::jsonb)
 from public.purchases pu join public.pdf_products p on p.id=pu.product_id
 join public.orders o on o.id=pu.order_id and o.status='approved' and not o.is_test
 where pu.user_id=auth.uid() $$;
revoke all on function public.my_pdfs() from public,anon;grant execute on function public.my_pdfs() to authenticated;
create or replace function public.grant_order_access(p_order uuid,p_user uuid) returns void language plpgsql security definer set search_path=public as $$
declare v_limit int;v_test boolean;
begin
 select coalesce(is_test,false) into v_test from public.orders where id=p_order;
 if coalesce(v_test,true) then return;end if;
 select coalesce((select (value->>'download_limit')::int from public.website_settings where key='security'),5) into v_limit;
 insert into public.purchases(user_id,product_id,order_id,download_limit)select p_user,oi.product_id,p_order,v_limit from public.order_items oi where oi.order_id=p_order on conflict(user_id,product_id)do nothing;
 insert into public.purchases(user_id,product_id,order_id,download_limit)select p_user,m,p_order,v_limit from public.order_items oi join public.pdf_products c on c.id=oi.product_id and c.product_type='combo'cross join lateral unnest(c.combo_items)m where oi.order_id=p_order and exists(select 1 from public.pdf_products x where x.id=m and x.deleted_at is null)on conflict(user_id,product_id)do nothing;
 update public.pdf_products set stock_qty=greatest(coalesce(stock_qty,0)-1,0)where stock_mode='limited'and id in(select product_id from public.order_items where order_id=p_order);
end $$;
revoke all on function public.grant_order_access(uuid,uuid) from public,anon,authenticated;
create or replace function public.admin_dashboard() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare today date:=(now() at time zone 'Asia/Kolkata')::date;j jsonb:='{}'::jsonb;
begin
 if not public.has_any_perm()then raise exception 'not allowed';end if;
 if public.has_perm('payments','view')then j:=j||jsonb_build_object('pending_payments',(select count(*)from public.payments p join public.orders o on o.id=p.order_id where p.status='pending'and not o.is_test));end if;
 if public.has_perm('orders','view')then j:=j||jsonb_build_object('orders_today',(select count(*)from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer'where not o.is_test and(o.created_at at time zone 'Asia/Kolkata')::date=today));end if;
 if public.has_perm('reports','view')then j:=j||jsonb_build_object('revenue_30_days',(select coalesce(sum(o.total),0)from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer'where o.status='approved'and not o.is_test and(o.created_at at time zone 'Asia/Kolkata')::date>today-30),'real_orders_30_days',(select count(*)from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer'where o.status='approved'and not o.is_test and(o.created_at at time zone 'Asia/Kolkata')::date>today-30));end if;
 if public.has_perm('products','view')then j:=j||jsonb_build_object('products_total',(select count(*)from public.pdf_products where deleted_at is null),'products_published',(select count(*)from public.pdf_products where deleted_at is null and is_published and is_active),'products_draft',(select count(*)from public.pdf_products where deleted_at is null and not is_published),'products_without_file',(select count(*)from public.pdf_products p where p.deleted_at is null and p.product_type='pdf'and not exists(select 1 from public.pdf_secure_files f where f.product_id=p.id)),'low_stock',(select count(*)from public.pdf_products where deleted_at is null and stock_mode='limited'and coalesce(stock_qty,0)<=3));end if;
 if public.has_perm('content_types','view')then j:=j||jsonb_build_object('content_published',(select count(*)from public.content_items where status='published'),'content_drafts',(select count(*)from public.content_items where status='draft'));end if;
 if public.has_perm('reviews','view')then j:=j||jsonb_build_object('pending_reviews',(select count(*)from public.reviews where status='pending'));end if;
 if public.has_perm('callbacks','view')then j:=j||jsonb_build_object('new_callbacks',(select count(*)from public.callback_requests where status='new'));end if;
 if public.has_perm('affiliates','view')then j:=j||jsonb_build_object('affiliate_applications',(select count(*)from public.affiliates where status='applied'));end if;
 if public.has_perm('customers','view')then j:=j||jsonb_build_object('customers_total',(select count(*)from public.profiles where role='customer'),'customers_new_7_days',(select count(*)from public.profiles where role='customer'and created_at>now()-interval '7 days'));end if;
 if public.has_perm('analytics','view')then j:=j||jsonb_build_object('visitors_today',(select count(distinct vid)from public.site_visits where day=today),'views_today',(select count(*)from public.site_visits where day=today));end if;
 return j;
end $$;
