create or replace function public.has_any_perm() returns boolean language sql stable security definer set search_path=public as $$
 select coalesce((select case when pr.is_disabled then false when not public.mfa_ok() then false
   when pr.role='admin' and (pr.is_super or not pr.admin_restricted) then true
   when pr.role in ('admin','subadmin') then exists (select 1 from public.staff_permissions sp where sp.profile_id=pr.id and sp.can_view) else false end
  from public.profiles pr where pr.id=auth.uid()), false) $$;
revoke all on function public.has_any_perm() from public; grant execute on function public.has_any_perm() to anon, authenticated;

create or replace function public.admin_dashboard() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; j jsonb := '{}'::jsonb;
begin
 if not public.has_any_perm() then raise exception 'not allowed'; end if;
 if public.has_perm('payments','view') then j := j || jsonb_build_object('pending_payments',(select count(*) from public.payments where status='pending')); end if;
 if public.has_perm('orders','view') then j := j || jsonb_build_object('orders_today',(select count(*) from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date=today)); end if;
 if public.has_perm('reports','view') then j := j || jsonb_build_object('revenue_30_days',(select coalesce(sum(o.total),0) from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where o.status='approved' and not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date > today-30),
     'real_orders_30_days',(select count(*) from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where o.status='approved' and not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date > today-30)); end if;
 if public.has_perm('products','view') then j := j || jsonb_build_object('products_total',(select count(*) from public.pdf_products where deleted_at is null),'products_published',(select count(*) from public.pdf_products where deleted_at is null and is_published and is_active),
     'products_draft',(select count(*) from public.pdf_products where deleted_at is null and not is_published),'products_without_file',(select count(*) from public.pdf_products p where p.deleted_at is null and p.product_type='pdf' and not exists (select 1 from public.pdf_secure_files f where f.product_id=p.id)),
     'low_stock',(select count(*) from public.pdf_products where deleted_at is null and stock_mode='limited' and coalesce(stock_qty,0)<=3)); end if;
 if public.has_perm('content_types','view') then j := j || jsonb_build_object('content_published',(select count(*) from public.content_items where status='published'),'content_drafts',(select count(*) from public.content_items where status='draft')); end if;
 if public.has_perm('reviews','view') then j := j || jsonb_build_object('pending_reviews',(select count(*) from public.reviews where status='pending')); end if;
 if public.has_perm('callbacks','view') then j := j || jsonb_build_object('new_callbacks',(select count(*) from public.callback_requests where status='new')); end if;
 if public.has_perm('affiliates','view') then j := j || jsonb_build_object('affiliate_applications',(select count(*) from public.affiliates where status='applied')); end if;
 if public.has_perm('customers','view') then j := j || jsonb_build_object('customers_total',(select count(*) from public.profiles where role='customer'),'customers_new_7_days',(select count(*) from public.profiles where role='customer' and created_at > now()-interval '7 days')); end if;
 if public.has_perm('analytics','view') then j := j || jsonb_build_object('visitors_today',(select count(distinct vid) from public.site_visits where day=today),'views_today',(select count(*) from public.site_visits where day=today)); end if;
 return j;
end $$;
