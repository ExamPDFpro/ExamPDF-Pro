-- Setting keys map to the right permission; staff list for staff managers; remaining reports/stats functions become permission-based.
create or replace function public.settings_perm(k text) returns text language sql immutable set search_path=public as $$
 select case k
  when 'pages' then 'pages' when 'extra' then 'pages'
  when 'social' then 'social' when 'social_links' then 'social'
  when 'i18n' then 'translations'
  when 'notice' then 'announcement' when 'announcement' then 'announcement'
  when 'hero' then 'homepage' when 'sections' then 'homepage' when 'trust' then 'homepage' when 'book' then 'homepage'
  when 'texts' then 'homepage' when 'theme' then 'homepage' when 'brand' then 'homepage' when 'header' then 'homepage'
  when 'hero_slider' then 'hero_slides'
  else 'settings' end $$;

create or replace function public.staff_people() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_perm('staff','view') then raise exception 'not allowed'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'email',p.email,'role',p.role,'is_disabled',p.is_disabled,'is_super',p.is_super and p.role='admin','admin_restricted',p.admin_restricted,'created_at',p.created_at) order by p.role, p.email) from public.profiles p where p.role in ('admin','subadmin')),'[]'::jsonb);
end $$;
revoke all on function public.staff_people() from public, anon;
grant execute on function public.staff_people() to authenticated;

create or replace function public.affiliate_stats() returns table(affiliate_id uuid, name text, email text, status text, commission_pct numeric, clicks bigint, sales bigint, sales_amount numeric, commission_earned numeric, commission_cancelled numeric, commission_paid numeric, commission_pending numeric)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_perm('affiliates','view') then raise exception 'not allowed'; end if;
 return query select a.id,a.name,a.email,a.status,a.commission_pct,
  (select count(*) from public.affiliate_clicks c where c.affiliate_id=a.id),
  (select count(*) from public.orders o where o.affiliate_id=a.id and o.status='approved'),
  (select coalesce(sum(o.total),0) from public.orders o where o.affiliate_id=a.id and o.status='approved'),
  e.earned, e.cancelled, pd.paid, e.earned-pd.paid
 from public.affiliates a
 cross join lateral (select coalesce(sum(o.commission_amount) filter (where o.commission_status='earned'),0) earned, coalesce(sum(o.commission_amount) filter (where o.commission_status='cancelled'),0) cancelled from public.orders o where o.affiliate_id=a.id) e
 cross join lateral (select coalesce(sum(p.amount),0) paid from public.affiliate_payouts p where p.affiliate_id=a.id) pd
 order by a.created_at desc;
end $$;

create or replace function public.admin_reports() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_perm('reports','view') then raise exception 'not allowed'; end if;
 return jsonb_build_object(
  'best_sellers',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select p.id,p.title,count(*) units,sum(oi.unit_price) revenue from public.order_items oi join public.orders o on o.id=oi.order_id and o.status='approved' join public.pdf_products p on p.id=oi.product_id group by p.id,p.title order by units desc limit 10) r),
  'direct',(select jsonb_build_object('orders',count(*),'amount',coalesce(sum(total),0)) from public.orders where status='approved' and affiliate_id is null),
  'affiliate',(select jsonb_build_object('orders',count(*),'amount',coalesce(sum(total),0),'commission',coalesce(sum(commission_amount) filter (where commission_status='earned'),0)) from public.orders where status='approved' and affiliate_id is not null),
  'coupons',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select c.code,count(o.id) uses,coalesce(sum(cr.discount) filter (where o.id is not null),0) total_discount from public.coupons c left join public.coupon_redemptions cr on cr.coupon_id=c.id left join public.orders o on o.id=cr.order_id and o.status='approved' group by c.code order by uses desc) r),
  'social',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select platform,count(*) clicks from public.social_clicks group by platform order by 2 desc) r),
  'shares',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select p.id,p.title,count(*) shares from public.share_events s join public.pdf_products p on p.id=s.product_id group by p.id,p.title order by 3 desc limit 10) r),
  'downloads',(select coalesce(jsonb_agg(r),'[]'::jsonb) from (select p.id,p.title,count(*) downloads from public.download_logs d join public.pdf_products p on p.id=d.product_id group by p.id,p.title order by 3 desc limit 10) r));
end $$;
