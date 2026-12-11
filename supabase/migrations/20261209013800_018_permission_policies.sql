-- 018_permission_policies
-- Wires the permission system (017) into the existing tables. Existing admin policies stay; these ADD permission-based access.
-- STATUS: applied and tested on STAGING only (33/33 real-login tests). NOT applied to production.
-- Production rollout needs the owner's approval. The seed block below keeps today's sub admins working as before.

create or replace function public.settings_perm(k text) returns text language sql immutable set search_path=public as $$
 select case k when 'pages' then 'pages' when 'social' then 'social' when 'i18n' then 'translations' else 'settings' end $$;
grant execute on function public.settings_perm(text) to anon, authenticated;

-- products
drop policy if exists "perm view products" on public.pdf_products;
create policy "perm view products" on public.pdf_products for select to authenticated using (public.has_perm('products','view'));
drop policy if exists "perm insert products" on public.pdf_products;
create policy "perm insert products" on public.pdf_products for insert to authenticated with check (public.has_perm('products','edit'));
drop policy if exists "perm update products" on public.pdf_products;
create policy "perm update products" on public.pdf_products for update to authenticated using (public.has_perm('products','edit')) with check (public.has_perm('products','edit'));
drop policy if exists "perm delete products" on public.pdf_products;
create policy "perm delete products" on public.pdf_products for delete to authenticated using (public.has_perm('products','delete'));
create or replace function public.guard_product_publish() returns trigger language plpgsql set search_path=public as $$
begin
 if auth.uid() is null then return new; end if;
 if public.is_admin() or public.has_perm('products','publish') then return new; end if;
 if tg_op='INSERT' then
   if new.is_published then raise exception 'publish permission required'; end if;
 elsif new.is_published is distinct from old.is_published and new.deleted_at is null then
   raise exception 'publish permission required';
 end if;
 return new;
end $$;
drop trigger if exists guard_product_publish_trg on public.pdf_products;
create trigger guard_product_publish_trg before insert or update on public.pdf_products for each row execute function public.guard_product_publish();
revoke all on function public.guard_product_publish() from public, anon, authenticated;

-- PDF files and covers
drop policy if exists "perm view secure files" on public.pdf_secure_files;
create policy "perm view secure files" on public.pdf_secure_files for select to authenticated using (public.has_perm('pdf_files','view'));
drop policy if exists "perm write secure files" on public.pdf_secure_files;
create policy "perm write secure files" on public.pdf_secure_files for insert to authenticated with check (public.has_perm('pdf_files','edit'));
drop policy if exists "perm update secure files" on public.pdf_secure_files;
create policy "perm update secure files" on public.pdf_secure_files for update to authenticated using (public.has_perm('pdf_files','edit')) with check (public.has_perm('pdf_files','edit'));
drop policy if exists "perm delete secure files" on public.pdf_secure_files;
create policy "perm delete secure files" on public.pdf_secure_files for delete to authenticated using (public.has_perm('pdf_files','delete'));
drop policy if exists "perm uploads website assets" on storage.objects;
create policy "perm uploads website assets" on storage.objects for insert to authenticated with check (public.has_perm('pdf_files','edit') and bucket_id in ('covers','pdf-previews','paid-pdfs'));
drop policy if exists "perm updates website assets" on storage.objects;
create policy "perm updates website assets" on storage.objects for update to authenticated using (public.has_perm('pdf_files','edit') and bucket_id in ('covers','pdf-previews','paid-pdfs')) with check (public.has_perm('pdf_files','edit') and bucket_id in ('covers','pdf-previews','paid-pdfs'));
drop policy if exists "perm deletes website assets" on storage.objects;
create policy "perm deletes website assets" on storage.objects for delete to authenticated using (public.has_perm('pdf_files','delete') and bucket_id in ('covers','pdf-previews','paid-pdfs'));
drop policy if exists "perm reads paid pdfs" on storage.objects;
create policy "perm reads paid pdfs" on storage.objects for select to authenticated using (bucket_id='paid-pdfs' and public.has_perm('pdf_files','view'));
drop policy if exists "perm reads payment proofs" on storage.objects;
create policy "perm reads payment proofs" on storage.objects for select to authenticated using (bucket_id='payment-proofs' and public.has_perm('payments','view'));

-- categories
drop policy if exists "perm view categories" on public.exam_categories;
create policy "perm view categories" on public.exam_categories for select to authenticated using (public.has_perm('categories','view'));
drop policy if exists "perm insert categories" on public.exam_categories;
create policy "perm insert categories" on public.exam_categories for insert to authenticated with check (public.has_perm('categories','edit'));
drop policy if exists "perm update categories" on public.exam_categories;
create policy "perm update categories" on public.exam_categories for update to authenticated using (public.has_perm('categories','edit')) with check (public.has_perm('categories','edit'));
drop policy if exists "perm delete categories" on public.exam_categories;
create policy "perm delete categories" on public.exam_categories for delete to authenticated using (public.has_perm('categories','delete'));

-- website settings (permission depends on the setting key)
drop policy if exists "perm insert settings" on public.website_settings;
create policy "perm insert settings" on public.website_settings for insert to authenticated with check (public.has_perm(public.settings_perm(key),'edit'));
drop policy if exists "perm update settings" on public.website_settings;
create policy "perm update settings" on public.website_settings for update to authenticated using (public.has_perm(public.settings_perm(key),'edit')) with check (public.has_perm(public.settings_perm(key),'edit'));
drop policy if exists "perm delete settings" on public.website_settings;
create policy "perm delete settings" on public.website_settings for delete to authenticated using (public.has_perm(public.settings_perm(key),'delete'));

-- reviews
drop policy if exists "perm view reviews" on public.reviews;
create policy "perm view reviews" on public.reviews for select to authenticated using (public.has_perm('reviews','view'));
drop policy if exists "perm update reviews" on public.reviews;
create policy "perm update reviews" on public.reviews for update to authenticated using (public.has_perm('reviews','edit')) with check (public.has_perm('reviews','edit'));
drop policy if exists "perm delete reviews" on public.reviews;
create policy "perm delete reviews" on public.reviews for delete to authenticated using (public.has_perm('reviews','delete'));
create or replace function public.guard_review_publish() returns trigger language plpgsql set search_path=public as $$
begin
 if auth.uid() is null then return new; end if;
 if new.status='published' and new.status is distinct from old.status and not (public.is_admin() or public.has_perm('reviews','publish')) then
   raise exception 'publish permission required'; end if;
 return new;
end $$;
drop trigger if exists guard_review_publish_trg on public.reviews;
create trigger guard_review_publish_trg before update on public.reviews for each row execute function public.guard_review_publish();
revoke all on function public.guard_review_publish() from public, anon, authenticated;

-- coupons
drop policy if exists "perm view coupons" on public.coupons;
create policy "perm view coupons" on public.coupons for select to authenticated using (public.has_perm('coupons','view'));
drop policy if exists "perm insert coupons" on public.coupons;
create policy "perm insert coupons" on public.coupons for insert to authenticated with check (public.has_perm('coupons','edit'));
drop policy if exists "perm update coupons" on public.coupons;
create policy "perm update coupons" on public.coupons for update to authenticated using (public.has_perm('coupons','edit')) with check (public.has_perm('coupons','edit'));
drop policy if exists "perm delete coupons" on public.coupons;
create policy "perm delete coupons" on public.coupons for delete to authenticated using (public.has_perm('coupons','delete'));

-- orders and payments (read)
drop policy if exists "perm view orders" on public.orders;
create policy "perm view orders" on public.orders for select to authenticated using (public.has_perm('orders','view'));
drop policy if exists "perm view order items" on public.order_items;
create policy "perm view order items" on public.order_items for select to authenticated using (public.has_perm('orders','view'));
drop policy if exists "perm view payments" on public.payments;
create policy "perm view payments" on public.payments for select to authenticated using (public.has_perm('payments','view'));

-- callbacks and activity log
drop policy if exists "perm view callbacks" on public.callback_requests;
create policy "perm view callbacks" on public.callback_requests for select to authenticated using (public.has_perm('callbacks','view'));
drop policy if exists "perm update callbacks" on public.callback_requests;
create policy "perm update callbacks" on public.callback_requests for update to authenticated using (public.has_perm('callbacks','edit')) with check (public.has_perm('callbacks','edit'));
drop policy if exists "perm delete callbacks" on public.callback_requests;
create policy "perm delete callbacks" on public.callback_requests for delete to authenticated using (public.has_perm('callbacks','delete'));
drop policy if exists "perm read activity" on public.activity_log;
create policy "perm read activity" on public.activity_log for select to authenticated using (public.has_perm('staff','view'));

-- affiliates: replace "any staff" with granted permissions
drop policy if exists "staff manage affiliates" on public.affiliates;
create policy "perm view affiliates" on public.affiliates for select to authenticated using (public.has_perm('affiliates','view'));
create policy "perm insert affiliates" on public.affiliates for insert to authenticated with check (public.has_perm('affiliates','edit'));
create policy "perm update affiliates" on public.affiliates for update to authenticated using (public.has_perm('affiliates','edit')) with check (public.has_perm('affiliates','edit'));
create policy "perm delete affiliates" on public.affiliates for delete to authenticated using (public.has_perm('affiliates','delete'));
drop policy if exists "staff manage affiliate links" on public.affiliate_links;
create policy "perm view affiliate links" on public.affiliate_links for select to authenticated using (public.has_perm('affiliate_links','view'));
create policy "perm insert affiliate links" on public.affiliate_links for insert to authenticated with check (public.has_perm('affiliate_links','edit'));
create policy "perm update affiliate links" on public.affiliate_links for update to authenticated using (public.has_perm('affiliate_links','edit')) with check (public.has_perm('affiliate_links','edit'));
create policy "perm delete affiliate links" on public.affiliate_links for delete to authenticated using (public.has_perm('affiliate_links','delete'));
drop policy if exists "staff read clicks" on public.affiliate_clicks;
create policy "perm read clicks" on public.affiliate_clicks for select to authenticated using (public.has_perm('affiliates','view'));
drop policy if exists "staff manage payouts" on public.affiliate_payouts;
create policy "perm view payouts" on public.affiliate_payouts for select to authenticated using (public.has_perm('affiliate_payouts','view'));
create policy "perm insert payouts" on public.affiliate_payouts for insert to authenticated with check (public.has_perm('affiliate_payouts','edit'));
create policy "perm update payouts" on public.affiliate_payouts for update to authenticated using (public.has_perm('affiliate_payouts','edit')) with check (public.has_perm('affiliate_payouts','edit'));
create policy "perm delete payouts" on public.affiliate_payouts for delete to authenticated using (public.has_perm('affiliate_payouts','delete'));

-- keep today's sub admins working exactly as before
insert into public.staff_permissions(profile_id,perm,can_view,can_edit,can_delete,can_publish)
select p.id, k.perm, true, true, true, false from public.profiles p cross join (values ('affiliates'),('affiliate_links'),('affiliate_payouts')) as k(perm)
where p.role='subadmin' on conflict (profile_id,perm) do nothing;

-- functions that checked only is_admin()/is_staff()
create or replace function public.admin_decide_payment(p_payment_id uuid, p_approve boolean) returns void language plpgsql security definer set search_path=public as $$
declare v_order uuid; v_user uuid; o public.orders%rowtype; v_limit int;
begin
 if not (public.is_admin() or public.has_perm('payments','edit')) then raise exception 'not allowed'; end if;
 select order_id,user_id into v_order,v_user from public.payments where id=p_payment_id for update;
 if v_order is null then raise exception 'payment not found'; end if;
 select * into o from public.orders where id=v_order for update;
 if o.status in ('refunded','cancelled') then raise exception 'order is %',o.status; end if;
 update public.payments set status=case when p_approve then 'approved' else 'rejected' end,reviewed_by=auth.uid(),reviewed_at=now() where id=p_payment_id;
 update public.orders set status=case when p_approve then 'approved' else 'rejected' end where id=v_order;
 if p_approve then
  select coalesce((select (value->>'download_limit')::int from public.website_settings where key='security'),5) into v_limit;
  insert into public.purchases(user_id,product_id,order_id,download_limit) select v_user,product_id,v_order,v_limit from public.order_items where order_id=v_order on conflict (user_id,product_id) do nothing;
  if o.affiliate_id is not null and o.commission_status='none' and coalesce(o.commission_pct,0)>0 then
   update public.orders set commission_amount=round(o.total*o.commission_pct/100,2),commission_status='earned' where id=v_order;
  end if;
 end if;
end $$;
create or replace function public.admin_refund_order(p_order_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
 if not (public.is_admin() or public.has_perm('refunds','edit')) then raise exception 'not allowed'; end if;
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null or o.status<>'approved' then raise exception 'only approved orders can be refunded'; end if;
 update public.orders set status='refunded',refunded_at=now(),commission_status=case when commission_status='earned' then 'cancelled' else commission_status end where id=p_order_id;
 delete from public.purchases where order_id=p_order_id;
end $$;
create or replace function public.affiliate_pdf_clicks() returns table(product_id uuid, title text, clicks bigint) language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_perm('affiliates','view') then raise exception 'not allowed'; end if;
 return query select p.id,p.title,count(c.id) from public.pdf_products p join public.affiliate_clicks c on c.product_id=p.id group by p.id,p.title order by 3 desc limit 20;
end $$;
create or replace function public.admin_link_affiliate(p_affiliate uuid, p_login_email text) returns text language plpgsql security definer set search_path=public,auth as $$
declare uid uuid; em text := lower(btrim(coalesce(p_login_email, '')));
begin
 if not public.has_perm('affiliates','edit') then raise exception 'not allowed'; end if;
 if not exists (select 1 from public.affiliates where id = p_affiliate) then raise exception 'affiliate not found'; end if;
 if em = '' then update public.affiliates set user_id = null where id = p_affiliate; return 'unlinked'; end if;
 select id into uid from auth.users where lower(email) = em and email_confirmed_at is not null;
 if uid is null then raise exception 'no_verified_user'; end if;
 if exists (select 1 from public.affiliates where user_id = uid and id <> p_affiliate) then raise exception 'already_linked_to_other'; end if;
 update public.affiliates set user_id = uid where id = p_affiliate;
 return 'linked';
end $$;

-- customer management (server-side search and pagination; staff cannot touch roles through it)
create or replace function public.staff_customer_list(p_search text default null, p_limit int default 20, p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare total bigint; rows jsonb; s text := nullif(btrim(coalesce(p_search,'')),'');
begin
 if not public.has_perm('customers','view') then raise exception 'not allowed'; end if;
 select count(*) into total from public.profiles p where p.role='customer' and (s is null or p.email ilike '%'||s||'%');
 select coalesce(jsonb_agg(x),'[]'::jsonb) into rows from (
  select p.id, p.email, p.created_at, p.is_disabled,
   (select count(*) from public.orders o where o.user_id=p.id) as orders,
   (select count(*) from public.purchases u where u.user_id=p.id) as purchases
  from public.profiles p where p.role='customer' and (s is null or p.email ilike '%'||s||'%')
  order by p.created_at desc limit least(greatest(p_limit,1),100) offset greatest(p_offset,0)) x;
 return jsonb_build_object('total',total,'rows',rows);
end $$;
create or replace function public.staff_set_customer_disabled(p_user uuid, p_disabled boolean) returns void language plpgsql security definer set search_path=public as $$
declare r text;
begin
 if not public.has_perm('customers','edit') then raise exception 'not allowed'; end if;
 select role into r from public.profiles where id=p_user;
 if r is null then raise exception 'user not found'; end if;
 if r<>'customer' then raise exception 'only customer accounts can be changed here'; end if;
 update public.profiles set is_disabled=coalesce(p_disabled,false) where id=p_user;
end $$;
revoke all on function public.staff_customer_list(text,int,int), public.staff_set_customer_disabled(uuid,boolean) from public, anon;
grant execute on function public.staff_customer_list(text,int,int), public.staff_set_customer_disabled(uuid,boolean) to authenticated;
