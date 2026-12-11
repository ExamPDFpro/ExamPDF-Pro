-- Recovered from production Supabase migration history.
-- version: 20261209014715
-- name: 031_product_availability_file_validation

create or replace function public.store_card(p public.pdf_products) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare c public.exam_categories%rowtype;avg_rating numeric;cnt int;ready boolean;
begin
 select * into c from public.exam_categories where id=p.category_id;
 select round(avg(v.rating)::numeric,1),count(*)::int into avg_rating,cnt from public.reviews v where v.product_id=p.id and v.status='published';
 if p.product_type='combo' then
  ready:=cardinality(p.combo_items)>0 and not exists(select 1 from unnest(p.combo_items) ci(id) where not exists(select 1 from public.pdf_secure_files f where f.product_id=ci.id));
 else ready:=exists(select 1 from public.pdf_secure_files f where f.product_id=p.id);end if;
 return jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'title_bn',p.title_bn,'title_hi',p.title_hi,'cover_url',p.cover_url,
 'price',p.selling_price,'original_price',p.original_price,'discount_pct',case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)::int else null end,
 'badge',p.badge,'product_type',p.product_type,'category',c.name,'category_slug',c.slug,'created_at',p.created_at,'is_demo',p.is_demo,
 'rating',case when cnt>0 then avg_rating end,'rating_count',cnt,'out_of_stock',(p.stock_mode='limited' and coalesce(p.stock_qty,0)<=0),'has_file',ready);
end $$;
create or replace function public.product_detail(p_slug text) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare p public.pdf_products%rowtype;c public.exam_categories%rowtype;rel jsonb;rel_signal text;fbt jsonb;combos jsonb;members jsonb;revs jsonb;rt record;ready boolean;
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
 if p.product_type='combo'then ready:=cardinality(p.combo_items)>0 and not exists(select 1 from unnest(p.combo_items)ci(id)where not exists(select 1 from public.pdf_secure_files f where f.product_id=ci.id));else ready:=exists(select 1 from public.pdf_secure_files f where f.product_id=p.id);end if;
 return jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'title_bn',p.title_bn,'title_hi',p.title_hi,'description',p.description,'description_bn',p.description_bn,'description_hi',p.description_hi,'cover_url',p.cover_url,'price',p.selling_price,'original_price',p.original_price,'discount_pct',case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)::int else null end,
 'category',case when c.id is null then null else jsonb_build_object('id',c.id,'name',c.name,'slug',c.slug)end,'exam_name',p.exam_name,'edition',p.edition,'language',p.language,'format',p.format,'publisher',p.publisher,'published_on',p.published_on,'tags',p.tags,'badge',p.badge,'highlights',p.highlights,'contents',p.contents,'faqs',p.faqs,'related_resources',p.related_resources,'delivery_info',p.delivery_info,'terms',p.terms,'tax_note',p.tax_note,'seo_title',p.seo_title,'seo_description',p.seo_description,'product_type',p.product_type,'is_demo',p.is_demo,
 'preview_enabled',p.preview_enabled,'preview_pdf_path',p.preview_pdf_path,'created_at',p.created_at,'availability',case when p.stock_mode='limited'and coalesce(p.stock_qty,0)<=0 then 'out_of_stock'when not ready then 'coming_soon'else 'available'end,'stock_left',case when p.stock_mode='limited'then p.stock_qty end,'rating',case when rt.n>0 then rt.a end,'rating_count',rt.n,'reviews',revs,'related',jsonb_build_object('signal',rel_signal,'items',rel),'frequently_bought_together',fbt,'in_combos',combos,'combo_members',members);
end $$;
