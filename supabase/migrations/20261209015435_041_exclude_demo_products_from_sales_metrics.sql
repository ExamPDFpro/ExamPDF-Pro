-- Recovered from production Supabase migration history.
-- version: 20261209015435
-- name: 041_exclude_demo_products_from_sales_metrics

create or replace function public.real_sales() returns table(product_id uuid,sales bigint) language sql stable security definer set search_path=public as $$
 select oi.product_id,count(*)::bigint from public.order_items oi join public.orders o on o.id=oi.order_id and o.status='approved' and not o.is_test
 join public.profiles pr on pr.id=o.user_id and pr.role='customer'
 join public.pdf_products p on p.id=oi.product_id and not p.is_demo
 group by oi.product_id $$;
create or replace function public.best_selling_products(p_limit int default 8) returns table(product_id uuid,sales bigint) language sql stable security definer set search_path=public as $$
 select pu.product_id,count(*)::bigint from public.purchases pu join public.orders o on o.id=pu.order_id and o.status='approved' and not o.is_test
 join public.profiles pr on pr.id=pu.user_id and pr.role='customer' join public.pdf_products p on p.id=pu.product_id and p.is_published and p.is_active and p.deleted_at is null and not p.is_demo
 group by pu.product_id order by count(*) desc limit greatest(p_limit,0)
$$;
