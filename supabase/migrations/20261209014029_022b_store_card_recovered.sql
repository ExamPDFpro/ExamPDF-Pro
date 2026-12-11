-- Recovered from production Supabase migration history.
-- version: 20261209014029
-- name: 022b_store_card_recovered

create or replace function public.store_card(p public.pdf_products) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare c public.exam_categories%rowtype; avg_rating numeric; cnt int;
begin
 select * into c from public.exam_categories where id=p.category_id;
 select round(avg(v.rating)::numeric,1),count(*)::int into avg_rating,cnt from public.reviews v where v.product_id=p.id and v.status='published';
 return jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'title_bn',p.title_bn,'title_hi',p.title_hi,'cover_url',p.cover_url,
 'price',p.selling_price,'original_price',p.original_price,'discount_pct',case when p.original_price>p.selling_price and p.original_price>0 then round((p.original_price-p.selling_price)*100/p.original_price)::int else null end,
 'badge',p.badge,'product_type',p.product_type,'category',c.name,'category_slug',c.slug,'created_at',p.created_at,'is_demo',p.is_demo,
 'rating',case when cnt>0 then avg_rating end,'rating_count',cnt,'out_of_stock',(p.stock_mode='limited' and coalesce(p.stock_qty,0)<=0),
 'has_file',exists(select 1 from public.pdf_secure_files f where f.product_id=p.id) or p.product_type='combo');
end $$;
