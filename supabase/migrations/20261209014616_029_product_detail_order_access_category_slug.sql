-- Recovered from production Supabase migration history.
-- version: 20261209014616
-- name: 029_product_detail_order_access_category_slug

create or replace function public.category_set_slug() returns trigger language plpgsql set search_path=public as $$
declare base text;cand text;k int:=1;
begin
 if new.slug is null or length(trim(new.slug))=0 then
  base:=coalesce(nullif(trim(both '-' from lower(regexp_replace(coalesce(new.name,''),'[^a-zA-Z0-9]+','-','g'))),''),'category');cand:=base;
  while exists(select 1 from public.exam_categories c where c.slug=cand and c.id is distinct from new.id)loop k:=k+1;cand:=base||'-'||k;end loop;new.slug:=cand;
 end if;return new;
end $$;
drop trigger if exists category_set_slug_trg on public.exam_categories;
create trigger category_set_slug_trg before insert or update of name,slug on public.exam_categories for each row execute function public.category_set_slug();
revoke all on function public.category_set_slug() from public,anon,authenticated;
create or replace function public.grant_order_access(p_order uuid,p_user uuid) returns void language plpgsql security definer set search_path=public as $$
declare v_limit int;
begin
 select coalesce((select (value->>'download_limit')::int from public.website_settings where key='security'),5) into v_limit;
 insert into public.purchases(user_id,product_id,order_id,download_limit)
 select p_user,oi.product_id,p_order,v_limit from public.order_items oi where oi.order_id=p_order on conflict(user_id,product_id)do nothing;
 insert into public.purchases(user_id,product_id,order_id,download_limit)
 select p_user,m,p_order,v_limit from public.order_items oi join public.pdf_products c on c.id=oi.product_id and c.product_type='combo' cross join lateral unnest(c.combo_items)m
 where oi.order_id=p_order and exists(select 1 from public.pdf_products x where x.id=m and x.deleted_at is null) on conflict(user_id,product_id)do nothing;
 update public.pdf_products set stock_qty=greatest(coalesce(stock_qty,0)-1,0) where stock_mode='limited' and id in(select product_id from public.order_items where order_id=p_order);
end $$;
revoke all on function public.grant_order_access(uuid,uuid) from public,anon,authenticated;
create or replace function public.product_detail(p_slug text) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare p public.pdf_products%rowtype;c public.exam_categories%rowtype;rel jsonb;rel_signal text;fbt jsonb;combos jsonb;members jsonb;revs jsonb;rt record;
begin
 select * into p from public.pdf_products where slug=p_slug and is_published and is_active and deleted_at is null;if p.id is null then return null;end if;
 select * into c from public.exam_categories where id=p.category_id;
 select round(avg(rating)::numeric,1)a,count(*)::int n into rt from public.reviews where product_id=p.id and status='published';
 select coalesce(jsonb_agg(jsonb_build_object('author',v.author_name,'rating',v.rating,'comment',v.comment,'created_at',v.created_at)order by v.created_at desc),'[]'::jsonb)into revs from(select * from public.reviews where product_id=p.id and status='published'order by created_at desc limit 10)v;
 if cardinality(p.related_product_ids)>0 then rel_signal:='chosen_by_admin';select coalesce(jsonb_agg(public.store_card(q)order by array_position(p.related_product_ids,q.id)),'[]'::jsonb)into rel from public.pdf_products q where q.id=any(p.related_product_ids)and q.id<>p.id and q.is_published and q.is_active and q.deleted_at is null;
 else rel_signal:='same_category';select coalesce(jsonb_agg(public.store_card(q)order by s.sales desc nulls last,q.created_at desc),'[]'::jsonb)into rel from(select * from public.pdf_products x where x.category_id=p.category_id and x.id<>p.id and x.is_published and x.is_active and x.deleted_at is null order by x.created_at desc limit 40)q left join public.real_sales()s on s.product_id=q.id limit 6;end if;
 select coalesce(jsonb_agg(public.store_card(q)),'[]'::jsonb)into fbt from(select o2.product_id from public.order_items o1 join public.orders o on o.id=o1.order_id and o.status='approved'and not o.is_test join public.profiles pr on pr.id=o.user_id and pr.role='customer' join public.order_items o2 on o2.order_id=o1.order_id and o2.product_id<>o1.product_id where o1.product_id=p.id group by o2.product_id order by count(*)desc limit 4)t join public.pdf_products q on q.id=t.product_id and q.is_published and q.is_active and q.deleted_at is null;
 select coalesce(jsonb_agg(public.store_card(q)),'[]'::jsonb)into combos from public.pdf_products q where q.product_type='combo'and p.id=any(q.combo_items)and q.is_published and q.is_active and q.deleted_at is null;
 select coalesce(jsonb_agg(public.store_card(q)order by array_position(p.combo_items,q.id)),'[]'::jsonb)into members from public.pdf_products q where q.id=any(p.combo_items)and q.deleted_at is null;
 return jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'title_bn',p.title_bn,'title_hi',p.title_hi,'description',p.description,'description_bn',p.description_bn,'description_hi',p.description_hi,
 'cover_url',p.cover_url,'price',p.selling_price,'original_price',p.original_price,'discount_pct',case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)::int else null end,
 'category',case when c.id is null then null else jsonb_build_object('id',c.id,'name',c.name,'slug',c.slug)end,'exam_name',p.exam_name,'edition',p.edition,'language',p.language,'format',p.format,'publisher',p.publisher,'published_on',p.published_on,'tags',p.tags,
 'badge',p.badge,'highlights',p.highlights,'contents',p.contents,'faqs',p.faqs,'related_resources',p.related_resources,'delivery_info',p.delivery_info,'terms',p.terms,'tax_note',p.tax_note,'seo_title',p.seo_title,'seo_description',p.seo_description,'product_type',p.product_type,'is_demo',p.is_demo,
 'preview_enabled',p.preview_enabled,'preview_pdf_path',p.preview_pdf_path,'created_at',p.created_at,
 'availability',case when p.stock_mode='limited'and coalesce(p.stock_qty,0)<=0 then 'out_of_stock'when p.product_type='pdf'and not exists(select 1 from public.pdf_secure_files f where f.product_id=p.id)then 'coming_soon'else 'available'end,
 'stock_left',case when p.stock_mode='limited'then p.stock_qty end,'rating',case when rt.n>0 then rt.a end,'rating_count',rt.n,'reviews',revs,
 'related',jsonb_build_object('signal',rel_signal,'items',rel),'frequently_bought_together',fbt,'in_combos',combos,'combo_members',members);
end $$;
create or replace function public.products_by_ids(p_ids uuid[]) returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(public.store_card(p)),'[]'::jsonb)from public.pdf_products p where p.id=any((select coalesce(p_ids,'{}'::uuid[]))[1:12])and p.is_published and p.is_active and p.deleted_at is null $$;
grant execute on function public.product_detail(text),public.products_by_ids(uuid[]) to anon,authenticated;
