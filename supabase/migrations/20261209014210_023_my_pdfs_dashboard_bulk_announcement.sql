-- My PDFs, Admin dashboard summary, bulk product import (drafts, per-row errors), announcement bar setting validation. Additive.
create or replace function public.my_pdfs() returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('product_id',p.id,'slug',p.slug,'title',p.title,'title_bn',p.title_bn,'title_hi',p.title_hi,'cover_url',p.cover_url,'product_type',p.product_type,
   'purchased_at',pu.created_at,'downloads_left',greatest(pu.download_limit-pu.download_count,0),'download_limit',pu.download_limit,
   'has_file',exists(select 1 from public.pdf_secure_files f where f.product_id=p.id),
   'via_combo',not exists (select 1 from public.order_items oi where oi.order_id=pu.order_id and oi.product_id=pu.product_id)) order by pu.created_at desc),'[]'::jsonb)
 from public.purchases pu join public.pdf_products p on p.id=pu.product_id
 where pu.user_id=auth.uid() and exists (select 1 from public.orders o where o.id=pu.order_id and o.status='approved') $$;
revoke all on function public.my_pdfs() from public, anon; grant execute on function public.my_pdfs() to authenticated;

create or replace function public.admin_dashboard() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; j jsonb := '{}'::jsonb;
begin
 if not (public.has_perm('products','view') or public.has_perm('orders','view') or public.has_perm('payments','view') or public.has_perm('analytics','view') or public.has_perm('reports','view')
      or public.has_perm('customers','view') or public.has_perm('reviews','view') or public.has_perm('affiliates','view') or public.has_perm('callbacks','view') or public.has_perm('staff','view')) then raise exception 'not allowed'; end if;
 if public.has_perm('payments','view') then j := j || jsonb_build_object('pending_payments',(select count(*) from public.payments where status='pending')); end if;
 if public.has_perm('orders','view') then j := j || jsonb_build_object('orders_today',(select count(*) from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date=today)); end if;
 if public.has_perm('reports','view') then j := j || jsonb_build_object('revenue_30_days',(select coalesce(sum(o.total),0) from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where o.status='approved' and not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date > today-30),
     'real_orders_30_days',(select count(*) from public.orders o join public.profiles pr on pr.id=o.user_id and pr.role='customer' where o.status='approved' and not o.is_test and (o.created_at at time zone 'Asia/Kolkata')::date > today-30)); end if;
 if public.has_perm('products','view') then j := j || jsonb_build_object('products_total',(select count(*) from public.pdf_products where deleted_at is null),'products_published',(select count(*) from public.pdf_products where deleted_at is null and is_published and is_active),
     'products_draft',(select count(*) from public.pdf_products where deleted_at is null and not is_published),'products_without_file',(select count(*) from public.pdf_products p where p.deleted_at is null and p.product_type='pdf' and not exists (select 1 from public.pdf_secure_files f where f.product_id=p.id)),
     'low_stock',(select count(*) from public.pdf_products where deleted_at is null and stock_mode='limited' and coalesce(stock_qty,0)<=3)); end if;
 if public.has_perm('reviews','view') then j := j || jsonb_build_object('pending_reviews',(select count(*) from public.reviews where status='pending')); end if;
 if public.has_perm('callbacks','view') then j := j || jsonb_build_object('new_callbacks',(select count(*) from public.callback_requests where status='new')); end if;
 if public.has_perm('affiliates','view') then j := j || jsonb_build_object('affiliate_applications',(select count(*) from public.affiliates where status='applied')); end if;
 if public.has_perm('customers','view') then j := j || jsonb_build_object('customers_total',(select count(*) from public.profiles where role='customer'),'customers_new_7_days',(select count(*) from public.profiles where role='customer' and created_at > now()-interval '7 days')); end if;
 if public.has_perm('analytics','view') then j := j || jsonb_build_object('visitors_today',(select count(distinct vid) from public.site_visits where day=today),'views_today',(select count(*) from public.site_visits where day=today)); end if;
 return j;
end $$;
revoke all on function public.admin_dashboard() from public, anon; grant execute on function public.admin_dashboard() to authenticated;

create or replace function public.admin_bulk_create_products(p_rows jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare r jsonb; i int := 0; res jsonb := '[]'::jsonb; cat uuid; pid uuid; ok int := 0; bad int := 0;
begin
 if not public.has_perm('products','edit') then raise exception 'not allowed'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)=0 or jsonb_array_length(p_rows)>200 then raise exception 'send between 1 and 200 rows'; end if;
 for r in select * from jsonb_array_elements(p_rows) loop
  i := i+1;
  begin
   if coalesce(btrim(r->>'title'),'')='' then raise exception 'title is required'; end if;
   if (r->>'selling_price') is null or (r->>'selling_price')::numeric<0 then raise exception 'selling_price must be a number'; end if;
   if exists (select 1 from public.pdf_products where lower(title)=lower(btrim(r->>'title')) and coalesce(edition,'')=coalesce(r->>'edition','') and deleted_at is null) then raise exception 'duplicate title and edition'; end if;
   cat := null;
   if coalesce(r->>'category_slug','')<>'' then select id into cat from public.exam_categories where slug=r->>'category_slug'; if cat is null then raise exception 'unknown category_slug'; end if; end if;
   insert into public.pdf_products(title,description,category_id,selling_price,original_price,exam_name,edition,language,tags,is_published,is_active)
   values (btrim(r->>'title'), r->>'description', cat, (r->>'selling_price')::numeric, coalesce((r->>'original_price')::numeric,(r->>'selling_price')::numeric), r->>'exam_name', r->>'edition', r->>'language', coalesce(array(select jsonb_array_elements_text(r->'tags')),'{}'), false, true) returning id into pid;
   ok := ok+1; res := res || jsonb_build_array(jsonb_build_object('row',i,'ok',true,'id',pid));
  exception when others then bad := bad+1; res := res || jsonb_build_array(jsonb_build_object('row',i,'ok',false,'error',sqlerrm));
  end;
 end loop;
 return jsonb_build_object('created',ok,'failed',bad,'results',res,'note','Imported products are saved as drafts; attach the PDF files and publish them.');
end $$;
revoke all on function public.admin_bulk_create_products(jsonb) from public, anon; grant execute on function public.admin_bulk_create_products(jsonb) to authenticated;

insert into public.website_settings(key,value) values ('announcement','{"is_visible":false,"text":"","link":""}'::jsonb) on conflict (key) do nothing;
create or replace function public.validate_announcement() returns trigger language plpgsql set search_path=public as $$
begin
 if new.key <> 'announcement' then return new; end if;
 if jsonb_typeof(new.value->'is_visible') is distinct from 'boolean' then raise exception 'is_visible must be true or false'; end if;
 if char_length(coalesce(new.value->>'text',''))>200 then raise exception 'announcement text can be up to 200 characters'; end if;
 if coalesce(new.value->>'link','')<>'' and (new.value->>'link') !~* '^(https?://|/)' then raise exception 'announcement link must start with https://, http:// or /'; end if;
 return new;
end $$;
drop trigger if exists website_settings_validate_announcement on public.website_settings;
create trigger website_settings_validate_announcement before insert or update on public.website_settings for each row execute function public.validate_announcement();
revoke all on function public.validate_announcement() from public, anon, authenticated;
